"""Check a saved Playground Retail POS ledger without starting the app."""

import argparse
from collections import Counter
import json
from pathlib import Path
import sys


def audit(ledger):
    registers = ledger["registers"]
    reserved = Counter()
    for order in ledger["orders"]:
        if order["status"] == "Reserved":
            reserved[order["sku"], order["site"]] += order["qty"]

    issues = []
    known_locations = set()
    on_hand = 0
    for product in ledger["items"]:
        sku = product["sku"]
        if len(product["stock"]) != len(registers):
            issues.append(f"{sku} has a different number of stock records and registers.")
        for site, units in enumerate(product["stock"]):
            key = (sku, site)
            if key in known_locations:
                issues.append(f"{sku} has duplicate stock records for location {site + 1}.")
            known_locations.add(key)
            on_hand += units
            if units < 0 or reserved[key] > units:
                issues.append(
                    f"{sku} at location {site + 1} has {units} on hand "
                    f"and {reserved[key]} reserved."
                )

    for sku, site in sorted(reserved.keys() - known_locations):
        issues.append(f"{sku} has a reservation with no stock record at location {site + 1}.")

    open_variances = 0
    for site, register in enumerate(registers, start=1):
        card_difference = register["bank"] - register["card"]
        cash_difference = register["drawer"] - register["cash"]
        if card_difference or cash_difference:
            if register["closed"]:
                issues.append(f"Location {site} has a closed register with unmatched tenders.")
            else:
                open_variances += 1

    print(
        f"{len(ledger['items'])} products | {len(registers)} locations | "
        f"{on_hand} units on hand | {sum(reserved.values())} units reserved"
    )
    print(f"Registers awaiting variance review: {open_variances}")
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ledger", type=Path, nargs="?", default=Path(".data/shop.json"))
    args = parser.parse_args()

    try:
        ledger = json.loads(args.ledger.read_text(encoding="utf-8"))
        issues = audit(ledger)
    except (OSError, ValueError, TypeError, KeyError) as error:
        print(f"Could not audit {args.ledger}: {error}", file=sys.stderr)
        return 2

    if issues:
        print("\n".join(issues), file=sys.stderr)
        return 1

    print("Ledger checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
