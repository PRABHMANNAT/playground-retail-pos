import React, { useState, useEffect, useRef, createContext, useContext } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutGrid,
  Store,
  ShoppingCart,
  ArrowLeftRight,
  ClipboardCheck,
  Package,
  ReceiptText,
  Globe,
  RefreshCw,
  BookOpen,
  History,
  ChevronRight,
  ChevronLeft,
  Search,
  Bell,
  Menu,
  X,
  ArrowUpRight,
  Plus,
  Boxes,
  TriangleAlert,
  Wallet,
  Truck,
  ArrowRight,
  Download,
  ScanBarcode,
  RotateCcw,
  ShoppingBag,
  CircleCheck,
  Minus,
  Tag,
  Archive,
  Mail,
  CreditCard,
  Table2,
} from 'lucide-react'
import { BarChart, Bar, CartesianGrid, Tooltip, XAxis, YAxis, ResponsiveContainer } from 'recharts'
import { salesReport } from './sales.js'
import { shop } from './shop.js'
import shopLogo from './sydney-cigar-house.svg?inline'
import {
  stores,
  sum,
  price,
  units,
  free,
  reserved,
  packCode,
  services,
  tasks,
  matches,
  money,
  variance,
  saleTotal,
  registerTotal,
  clock,
  dateLabel,
  adjustPrices,
} from './model.js'
import '@fontsource-variable/geist/index.css'
import './playground.css'
import './app.css'

const pages = [
  ['Overview', LayoutGrid],
  ['Point of sale', ShoppingCart],
  ['Stock by store', Boxes],
  ['Transfers', ArrowLeftRight],
  ['Stocktakes', ClipboardCheck],
  ['Products & pricing', Tag],
  ['Online orders', Globe],
  ['Reconciliation', ReceiptText],
  ['Integrations', RefreshCw],
  ['Activity log', History],
  ['Staff guide', BookOpen],
]
const Context = createContext()
const useShop = () => useContext(Context)
const itemFor = (s, sku) => s.items.find((p) => p.sku === sku)
const totalStock = (s) => sum(s.items.map((p) => sum(p.stock)))
const shortages = (s) =>
  s.items
    .flatMap((p) => stores.map((name, i) => ({ p, i, qty: free(s, p, i) })))
    .filter((row) => row.qty < row.p.min)
const issues = (s) => s.issues.filter(Boolean).length
const difference = (r) => r.bank !== r.card || r.cash !== r.drawer
const pending = (s) => s.transfers.filter((t) => t.status === 'In transit')
const preview = (p, box) => (box ? 'Box of ' + p.pack : 'Single')
const initialPage = () =>
  Math.max(
    0,
    pages.findIndex(
      ([name]) => encodeURIComponent(name) === location.hash.slice(1).replaceAll('&', '%26'),
    ),
  )
const Pill = ({ children, tone = '' }) => <span className={'pill ' + tone}>{children}</span>
const numeral = (n) => n.toLocaleString('en-AU')
function Product({ p, detail }) {
  return (
    <div className="product">
      <span className={'tile ' + (p.type === 'Accessories' ? 'blue' : '')}>
        {p.type === 'Accessories' ? <Archive /> : <Package />}
      </span>
      <div>
        <b>{p.name}</b>
        <small>{detail || p.sku}</small>
      </div>
    </div>
  )
}
function Panel({ title, action, children, className = '' }) {
  return (
    <section className={'panel ' + className}>
      {title && (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
function Field({ label, children }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  )
}
function Select({ value, set, options, label = 'Choose option', ...rest }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => set(Number(e.target.value))} {...rest}>
      {options.map((option, i) => (
        <option key={i} value={i}>
          {option}
        </option>
      ))}
    </select>
  )
}
function Lookup({ value, set, submit }) {
  return (
    <div className="lookup">
      <ScanBarcode />
      <input
        aria-label="Find product"
        placeholder="Search name, SKU or barcode"
        value={value}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && submit) submit()
        }}
      />
      {value && (
        <button aria-label="Clear search" onClick={() => set('')}>
          <X />
        </button>
      )}
    </div>
  )
}
function Table({ cols, children, empty }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="empty">{empty}</p>}
    </div>
  )
}
function exportCSV(name, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value)
          return '"' + (/^[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
function App() {
  const [s, setState] = useState(null),
    [page, setPage] = useState(initialPage)
  const [modal, show] = useState(null),
    [toast, say] = useState(''),
    [error, fail] = useState('')
  const [busy, lock] = useState(false),
    [open, setOpen] = useState(false),
    [collapsed, collapse] = useState(false)
  const [site, setSite] = useState(0),
    [cart, setCart] = useState([])
  const pane = useRef(),
    dialog = useRef()
  const close = () => {
    show(null)
    fail('')
  }
  function go(i) {
    location.hash = encodeURIComponent(pages[i][0])
    close()
    setOpen(false)
    setPage(i)
    pane.current?.scrollTo(0, 0)
  }
  useEffect(() => {
    shop()
      .then((data) => {
        if (!data.items) throw Error()
        setState(data)
      })
      .catch(() => fail('Could not open the demo ledger. Reload to try again.'))
    const nav = () => {
      setPage(initialPage())
      close()
      setOpen(false)
    }
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        show({ type: 'find' })
      }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('hashchange', nav)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', nav)
      window.removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => say(''), 3200)
      return () => clearTimeout(t)
    }
  }, [toast])
  async function act(action, message) {
    if (busy) return
    lock(true)
    fail('')
    try {
      const data = await shop({ ...action, version: s.version })
      if (data.error) {
        if (data.state) {
          setState(data.state)
          show(null)
          setCart([])
        }
        fail(data.error)
        return
      }
      setState(data)
      close()
      if (action.type === 'reset') {
        setCart([])
        setSite(0)
        go(0)
      }
      if (action.type === 'sale') {
        setCart([])
        show({ type: 'receipt', sale: data.sales[0] })
      }
      say(message || 'Changes saved')
      return data
    } catch {
      fail('Unable to confirm the change. Reload to check the latest stock.')
    } finally {
      lock(false)
    }
  }
  if (!s) return <div className="empty">{error || 'Opening Sydney Cigar House…'}</div>
  const counts = {
    3: pending(s).length,
    5: s.drafts.length,
    6: s.orders.filter((o) => o.status === 'Reserved').length,
    7: s.registers.filter(difference).length,
    8: issues(s),
  }
  const View = [
    Overview,
    POS,
    Stock,
    Transfers,
    Counts,
    Catalog,
    Orders,
    Settlement,
    Integrations,
    Activity,
    Guide,
  ][page]
  return (
    <Context.Provider value={{ s, act, go, show, close, busy, site, setSite, cart, setCart }}>
      <div className="pg-app">
        {open && <button className="shade" aria-label="Close menu" onClick={() => setOpen(false)} />}
        <aside className={'pg-sidebar ' + (collapsed ? 'is-collapsed ' : '') + (open ? 'open' : '')}>
          <button onClick={() => go(0)} className="pg-brand" aria-label="Sydney Cigar House home">
            <img width="31" height="44" src={shopLogo} alt="" />
            <span className="pg-nav-label">
              Sydney
              <br />
              Cigar House
            </span>
          </button>
          <button
            className="pg-collapse"
            aria-label="Toggle sidebar"
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </button>
          <nav className="pg-navigation">
            {pages.map(([name, Icon], i) => (
              <React.Fragment key={name}>
                {[0, 7].includes(i) && (
                  <p className="pg-nav-heading pg-nav-label">{i ? 'Operations' : 'Workspace'}</p>
                )}
                <button
                  title={name}
                  aria-label={name}
                  aria-current={i === page ? 'page' : undefined}
                  className={'pg-nav-item ' + (i === page ? 'is-active' : '')}
                  onClick={() => go(i)}
                >
                  <Icon />
                  <span className="pg-nav-label">{name}</span>
                  {!!counts[i] && <span className="pg-nav-count pg-nav-label">{counts[i]}</span>}
                </button>
              </React.Fragment>
            ))}
          </nav>
          <div className="pg-sidebar-bottom">
            <button
              className="pg-nav-item reset"
              onClick={() => show({ type: 'reset' })}
              title="Reset demo"
            >
              <RotateCcw />
              <span className="pg-nav-label">Reset demo</span>
            </button>
            <div className="pg-profile">
              <span className="pg-profile-avatar">SC</span>
              <span className="pg-nav-label">
                <strong>Sydney Cigar House</strong>
                <small>Store manager · Demo</small>
              </span>
            </div>
          </div>
        </aside>
        <main className="pg-main-surface">
          <div className="pg-topbar">
            <button
              className="hamburger"
              aria-label="Open navigation"
              onClick={() => {
                collapse(false)
                setOpen(true)
              }}
            >
              <Menu />
            </button>
            <div className="pg-breadcrumb">
              <Store />
              <span>Sydney Cigar House</span>
              <ChevronRight />
              <strong>{pages[page][0]}</strong>
            </div>
            <div className="pg-topbar-actions">
              <button
                className="pg-global-search"
                aria-label="Search products"
                onClick={() => show({ type: 'find' })}
              >
                <Search />
                <span>Search products or SKU</span>
                <kbd>Ctrl K</kbd>
              </button>
              <button
                className="pg-icon-button"
                aria-label="Open alerts"
                onClick={() => show({ type: 'alerts' })}
              >
                <Bell />
                {(issues(s) > 0 || shortages(s).length > 0 || counts[7] > 0) && <i />}
              </button>
            </div>
          </div>
          <div className="content" ref={pane}>
            {error && !modal && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <div key={page} className={page === 0 ? 'page overview' : 'page'}>
              <View />
            </div>
          </div>
        </main>
        <dialog
          ref={dialog}
          onCancel={close}
          onClick={(e) => {
            if (e.target === dialog.current) close()
          }}
        >
          {modal && (
            <div className="modal">
              <button className="dismiss" aria-label="Close" onClick={close}>
                <X />
              </button>
              <Modal key={modal.type + modal.sku} m={modal} />
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </dialog>
        {toast && (
          <div className="toast" role="status">
            <CircleCheck />
            {toast}
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
function Title({ title, sub, children }) {
  return (
    <div className="title">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}
function Metrics({ rows }) {
  return (
    <div className="pg-metrics-section">
      <div className="pg-metric-grid">
        {rows.map(([label, value, Icon, fn, detail], i) => (
          <button key={label} onClick={fn} className={'pg-metric-card pg-metric-' + i}>
            <div className="metric-top">
              <span className="pg-metric-icon">
                <Icon />
              </span>
              {label}
              <ArrowUpRight />
            </div>
            <strong>{value}</strong>
            <small>{detail}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
function Alerts() {
  const { s, go, show } = useShop()
  const low = shortages(s),
    register = s.registers.findIndex(difference)
  const entries = [
    register !== -1 && [
      ReceiptText,
      'Payment mismatch',
      stores[register] + ' · ' + money(variance(s.registers[register])) + ' variance',
      () => show({ type: 'settle', site: register }),
      'red',
    ],
    low.length > 0 && [
      TriangleAlert,
      low.length + ' low stock ' + (low.length === 1 ? 'line' : 'lines'),
      low[0].p.name + ' · ' + low[0].qty + ' left',
      () => show({ type: 'low' }),
      'gold',
    ],
    issues(s) > 0 && [
      RefreshCw,
      issues(s) + ' sync exceptions',
      'Review channel updates',
      () => go(8),
      'blue',
    ],
    pending(s).length > 0 && [
      Truck,
      'Delivery in transit',
      pending(s)[0].id + ' → ' + stores[pending(s)[0].to],
      () => go(3),
      'green',
    ],
    s.drafts.length > 0 && [
      Tag,
      'Pricing awaiting review',
      s.drafts.length + ' pending',
      () => go(5),
      'blue',
    ],
  ].filter(Boolean)
  return (
    <div>
      {entries.map(([Icon, name, desc, fn, tone]) => (
        <button className="row" key={name} onClick={fn}>
          <span className={'tile ' + tone}>
            <Icon />
          </span>
          <div>
            <b>{name}</b>
            <small>{desc}</small>
          </div>
          <ChevronRight />
        </button>
      ))}
      {!entries.length && <p className="empty">All caught up.</p>}
    </div>
  )
}
function SalesTooltip({ active, payload }) {
  const row = payload?.[0]?.payload
  if (!active || !row) return null
  return (
    <div className="sales-tip">
      <b>{row.day} · AUD</b>
      <div className="between">
        In store <b>{money(row.retail)}</b>
      </div>
      <div className="between">
        Online <b>{money(row.online)}</b>
      </div>
      <div className="between">
        Total <b>{money(row.total)}</b>
      </div>
    </div>
  )
}
function SalesChart() {
  const { s, show } = useShop()
  const [range, choose] = useState(0)
  const days = range ? 30 : 7
  const report = salesReport(s, days)
  return (
    <Panel
      className="sales-panel"
      title="Sales by channel"
      action={
        <div className="actions">
          <Select
            label="Sales period"
            options={['Last 7 days', 'Last 30 days']}
            value={range}
            set={choose}
          />
          <button
            className="figures"
            aria-label="View daily sales figures"
            title="View daily sales figures"
            onClick={() => show({ type: 'figures', days })}
          >
            <Table2 />
          </button>
        </div>
      }
    >
      <div className="legend">
        <div>
          In store <b>{money(report.retail)}</b>
        </div>
        <div>
          Online <b>{money(report.online)}</b>
        </div>
        <div>
          Daily avg. <b>{money(report.average)}</b>
        </div>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={report.rows}
            margin={{ top: 8, right: 12, bottom: 1, left: 0 }}
            barCategoryGap={range ? '14%' : '22%'}
            aria-label={
              'Daily in-store and online sales in Australian dollars for the last ' + days + ' days'
            }
          >
            <CartesianGrid vertical={false} stroke="#e5e7df" strokeDasharray="4 4" />
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tickMargin={9}
              minTickGap={12}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 'auto']}
              width={48}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => '$' + (v >= 100000 ? v / 100000 + 'k' : v / 100)}
            />
            <Tooltip content={<SalesTooltip />} cursor={{ fill: '#f2f4eb' }} isAnimationActive={false} />
            <Bar
              dataKey="retail"
              name="In store"
              stackId="sales"
              maxBarSize={40}
              fill="#93b951"
              isAnimationActive={false}
            />
            <Bar
              dataKey="online"
              name="Online"
              stackId="sales"
              maxBarSize={40}
              fill="#9782c7"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}

function DailyFigures({ days }) {
  const { s } = useShop()
  const report = salesReport(s, days)
  const columns = ['Date', ...stores, 'In store', 'Online', 'Total']
  const rows = report.rows
    .toReversed()
    .map((row) => [row.date, ...row.stores, row.retail, row.online, row.total])
  const totals = [
    'Total',
    ...stores.map((_, i) => sum(report.rows.map((row) => row.stores[i]))),
    report.retail,
    report.online,
    report.total,
  ]
  function downloadReport() {
    const amounts = [...rows, totals].map(([name, ...values]) => [
      name,
      ...values.map((cents) => (cents / 100).toFixed(2)),
    ])
    exportCSV('sales-AUD-' + days + '-days', [columns, ...amounts])
  }
  return (
    <>
      <h2>Daily sales · {days} days</h2>
      <p>
        Amounts in AUD. The current shift includes recorded register sales and online orders less
        refunds. Earlier days use sample store and online totals.
      </p>
      <div className="daily-table">
        <Table cols={columns}>
          {[totals, ...rows].map((row) => (
            <tr key={row[0]}>
              {row.map((value, i) => (
                <td key={columns[i]}>{i === 0 ? value : money(value)}</td>
              ))}
            </tr>
          ))}
        </Table>
      </div>
      <button className="btn dark" onClick={downloadReport}>
        <Download />
        Export daily sales
      </button>
    </>
  )
}
function Overview() {
  const { s, go, show } = useShop()
  return (
    <>
      <Title title="Store overview" sub={dateLabel(s.day) + ' · All 3 stores and online · AUD'}>
        <button className="btn" onClick={() => show({ type: 'send' })}>
          <ArrowLeftRight />
          New transfer
        </button>
        <button className="btn dark" onClick={() => go(1)}>
          <Plus />
          New sale
        </button>
      </Title>
      <Metrics
        rows={[
          ['Sales today', money(saleTotal(s)), Wallet, () => go(7), money(s.web) + ' online'],
          [
            'Stock on hand',
            numeral(totalStock(s)),
            Boxes,
            () => go(2),
            s.items.length + ' products across 3 stores',
          ],
          [
            'In transit',
            sum(pending(s).map((t) => t.qty)) + ' units',
            Truck,
            () => go(3),
            pending(s).length + ' open ' + (pending(s).length === 1 ? 'transfer' : 'transfers'),
          ],
          [
            'Low stock',
            shortages(s).length,
            TriangleAlert,
            () => show({ type: 'low' }),
            'Below store minimum',
          ],
        ]}
      />
      <div className="split">
        <SalesChart />
        <Panel title="Needs attention" className="alerts">
          <Alerts />
        </Panel>
      </div>
      <Panel
        title="Stores at a glance"
        action={
          <button className="link" onClick={() => go(2)}>
            View inventory <ArrowRight />
          </button>
        }
      >
        <Table cols={['Location', 'On hand', 'Reserved', 'Available', 'Sales today', 'Settlement']}>
          {stores.map((name, i) => {
            const stock = sum(s.items.map((p) => p.stock[i])),
              available = sum(s.items.map((p) => free(s, p, i))),
              r = s.registers[i]
            return (
              <tr key={name}>
                <td>
                  <button className="inline" onClick={() => show({ type: 'settle', site: i })}>
                    <Store />
                    {name}
                  </button>
                </td>
                <td>{stock}</td>
                <td>{stock - available}</td>
                <td>{available}</td>
                <td>{money(registerTotal(r))}</td>
                <td>
                  <Status r={r} />
                </td>
              </tr>
            )
          })}
        </Table>
      </Panel>
    </>
  )
}
function Status({ r }) {
  return difference(r) ? (
    <Pill tone="red">Review {money(variance(r))}</Pill>
  ) : (
    <Pill tone="green">{r.closed ? 'Settled' : 'Matched'}</Pill>
  )
}
function Stock() {
  const { s, show } = useShop()
  const [q, search] = useState(''),
    [filter, setFilter] = useState(0)
  const rows = s.items.filter(
    (p) => matches(p, q) && (!filter || stores.some((_, i) => free(s, p, i) < p.min)),
  )
  return (
    <>
      <Title
        title="Stock by store"
        sub="Available units exclude online reservations and transfers in transit."
      >
        <button
          className="btn"
          onClick={() =>
            exportCSV('store-stock', [
              ['SKU', 'Product', 'Location', 'On hand', 'Reserved', 'Available'],
              ...rows.flatMap((p) =>
                stores.map((name, i) => [
                  p.sku,
                  p.name,
                  name,
                  p.stock[i],
                  reserved(s, p.sku, i),
                  free(s, p, i),
                ]),
              ),
            ])
          }
        >
          <Download />
          Export
        </button>
        <button className="btn dark" onClick={() => show({ type: 'send' })}>
          <ArrowLeftRight />
          New transfer
        </button>
      </Title>
      <Panel>
        <div className="tools">
          <Lookup value={q} set={search} />
          <Select
            label="Stock level"
            options={['All products', 'Low stock only']}
            value={filter}
            set={setFilter}
          />
        </div>
        <Table
          cols={['Product', ...stores, 'On hand', 'Reserved', '']}
          empty={!rows.length && 'No matching stock.'}
        >
          {rows.map((p) => (
            <tr key={p.sku}>
              <td>
                <button onClick={() => show({ type: 'detail', sku: p.sku })}>
                  <Product p={p} />
                </button>
              </td>
              {stores.map((name, i) => (
                <td key={name}>
                  <button
                    className={'stock ' + (free(s, p, i) < p.min ? 'warn' : '')}
                    title={'Count at ' + name}
                    onClick={() => show({ type: 'count', sku: p.sku, site: i })}
                  >
                    {free(s, p, i)}
                    {free(s, p, i) < p.min && <TriangleAlert />}
                  </button>
                </td>
              ))}
              <td>{sum(p.stock)}</td>
              <td>{sum(stores.map((_, i) => reserved(s, p.sku, i)))}</td>
              <td>
                <button className="btn compact" onClick={() => show({ type: 'send', sku: p.sku })}>
                  Transfer
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
function Transfers() {
  const { s, show } = useShop()
  return (
    <>
      <Title title="Transfers" sub="Stock leaves the sending store immediately and arrives on receipt.">
        <button className="btn dark" onClick={() => show({ type: 'send' })}>
          <Plus />
          New transfer
        </button>
      </Title>
      <Panel>
        <Table cols={['Transfer', 'Product', 'From', 'To', 'Units', 'Status', '']}>
          {s.transfers.map((t) => (
            <tr key={t.id}>
              <td>{t.id}</td>
              <td>
                <Product p={itemFor(s, t.sku)} />
              </td>
              <td>{stores[t.from]}</td>
              <td>{stores[t.to]}</td>
              <td>{t.qty}</td>
              <td>
                <Pill tone={t.status === 'Received' ? 'green' : 'blue'}>{t.status}</Pill>
              </td>
              <td>
                {t.status === 'In transit' && (
                  <button className="btn compact" onClick={() => show({ type: 'receive', transfer: t })}>
                    Receive
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
function Counts() {
  const { s, show } = useShop()
  const [site, select] = useState(0),
    [q, search] = useState('')
  const rows = s.items.filter((p) => matches(p, q))
  return (
    <>
      <Title title="Stocktakes" sub="Count physical singles, including units set aside for web orders.">
        <Select label="Store" options={stores} value={site} set={select} />
      </Title>
      <Panel title="Recent counts">
        <Events list={s.events.filter((e) => e.kind === 'Stocktake').slice(0, 3)} />
      </Panel>
      <Panel>
        <div className="tools">
          <Lookup value={q} set={search} />
        </div>
        <Table
          cols={['Product', 'Box size', 'On hand', 'Reserved', '']}
          empty={!rows.length && 'No products found.'}
        >
          {rows.map((p) => (
            <tr key={p.sku}>
              <td>
                <Product p={p} />
              </td>
              <td>{p.pack}</td>
              <td>{p.stock[site]}</td>
              <td>{reserved(s, p.sku, site)}</td>
              <td>
                <button
                  className="btn compact"
                  onClick={() => show({ type: 'count', site, sku: p.sku })}
                >
                  Count stock
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
function Catalog() {
  const { s, show } = useShop()
  const [q, search] = useState('')
  const rows = s.items.filter((p) => matches(p, q))
  return (
    <>
      <Title
        title="Products & pricing"
        sub="Stage a change, verify the pack conversion, then publish across channels."
      >
        <button className="btn dark" onClick={() => show({ type: 'adjustPrices', query: q })}>
          <Tag /> Adjust prices
        </button>
      </Title>
      {s.drafts.length > 0 && (
        <Panel title="Ready for review">
          {s.drafts.map((d) => (
            <button key={d.sku} className="row" onClick={() => show({ type: 'review', sku: d.sku })}>
              <Tag />
              <div>
                <b>{itemFor(s, d.sku).name}</b>
                <small>
                  {money(d.price)} single · {money(d.box)} per box of {d.pack}
                </small>
              </div>
              <span>Review change</span>
              <ChevronRight />
            </button>
          ))}
        </Panel>
      )}
      <Panel>
        <div className="tools">
          <Lookup value={q} set={search} />
          <span>{rows.length} products</span>
        </div>
        <Table
          cols={['Product', 'Classification', 'Single', 'Box SKU', 'Box price', 'Channels', '']}
          empty={!rows.length && 'No matching products.'}
        >
          {rows.map((p) => (
            <tr key={p.sku}>
              <td>
                <button onClick={() => show({ type: 'detail', sku: p.sku })}>
                  <Product p={p} />
                </button>
              </td>
              <td>
                {p.shape}
                <small>{p.origin}</small>
              </td>
              <td>{money(p.price)}</td>
              <td>
                {packCode(p)}
                <small>{p.pack} units</small>
              </td>
              <td>{money(p.box)}</td>
              <td>
                {p.sku === 'HOY-E02' && s.issues[1] ? (
                  <Pill tone="gold">Web $76</Pill>
                ) : (
                  <Pill tone="green">In sync</Pill>
                )}
              </td>
              <td>
                {s.drafts.some((d) => d.sku === p.sku) ? (
                  <button className="btn compact" onClick={() => show({ type: 'review', sku: p.sku })}>
                    Review
                  </button>
                ) : (
                  <button className="btn compact" onClick={() => show({ type: 'stage', sku: p.sku })}>
                    Edit
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </>
  )
}
function POS() {
  const { s, site, setSite, cart, setCart, show, act, busy } = useShop()
  const [q, search] = useState(''),
    [method, pay] = useState(0),
    [mode, pack] = useState(0)
  const rows = s.items.filter((p) => matches(p, q))
  const left = (p) =>
    free(s, p, site) - sum(cart.filter((l) => l.sku === p.sku).map((l) => l.qty * units(p, l.box)))
  const total = sum(cart.map((l) => price(itemFor(s, l.sku), l.box) * l.qty))
  const closed = s.registers[site].closed
  function change(p, box, delta) {
    if (delta > 0 && (closed || left(p) < units(p, box))) return
    const found = cart.find((l) => l.sku === p.sku && l.box === box)
    if (found)
      setCart(cart.map((l) => (l === found ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0))
    else if (delta > 0) setCart([...cart, { sku: p.sku, qty: 1, box }])
  }
  const isBox = (p) => mode === 1 || q.trim().toUpperCase() === packCode(p)
  function scan() {
    if (rows.length === 1) {
      const p = rows[0]
      if (left(p) >= units(p, isBox(p)) && !closed) {
        change(p, isBox(p), 1)
        search('')
      } else show({ type: 'detail', sku: p.sku })
    }
  }
  const conflict = cart.some((l) => left(itemFor(s, l.sku)) < 0)
  return (
    <>
      <Title
        title="Point of sale"
        sub="Scan a barcode or enter a SKU. Prices and available units follow the selected store."
      >
        <Select value={site} options={stores} set={setSite} label="Register location" />
      </Title>
      {closed && (
        <p className="notice">This register is settled. Choose another location to make a sale.</p>
      )}
      <div className="split pos">
        <Panel>
          <div className="tools">
            <Lookup value={q} set={search} submit={scan} />
            <Select label="Packaging" options={['Singles', 'Boxes']} value={mode} set={pack} />
          </div>
          {rows.map((p) => {
            const box = isBox(p),
              available = Math.floor(left(p) / units(p, box))
            return (
              <div className="row" key={p.sku}>
                <button onClick={() => show({ type: 'detail', sku: p.sku })}>
                  <Product p={p} detail={(box ? packCode(p) : p.sku) + ' · ' + preview(p, box)} />
                </button>
                <div className="amount">
                  <b>{money(price(p, box))}</b>
                  <small>{Math.max(available, 0)} available</small>
                </div>
                {available > 0 ? (
                  <button
                    aria-label={'Add ' + p.name}
                    className="add"
                    disabled={closed}
                    onClick={() => change(p, box, 1)}
                  >
                    <Plus />
                  </button>
                ) : (
                  <button className="link" onClick={() => show({ type: 'send', sku: p.sku, to: site })}>
                    Source
                  </button>
                )}
              </div>
            )
          })}
          {!rows.length && <p className="empty">No matching product. Check the SKU or barcode.</p>}
        </Panel>
        <Panel
          title="Current sale"
          className="cart"
          action={
            cart.length > 0 && (
              <button className="link" onClick={() => setCart([])}>
                Clear
              </button>
            )
          }
        >
          {!cart.length && (
            <div className="empty">
              <ShoppingBag />
              <h3>Your basket is empty</h3>
              <p>Add a product using the plus button.</p>
            </div>
          )}
          {cart.map((l) => {
            const p = itemFor(s, l.sku)
            return (
              <div className="line" key={l.sku + String(l.box)}>
                <b>{p.name}</b>
                <small>
                  {preview(p, l.box)} · {l.qty * units(p, l.box)} units
                </small>
                <div className="between">
                  <div className="stepper">
                    <button aria-label="Remove one" onClick={() => change(p, l.box, -1)}>
                      <Minus />
                    </button>
                    {l.qty}
                    <button
                      aria-label="Add one"
                      disabled={closed || left(p) < units(p, l.box)}
                      onClick={() => change(p, l.box, 1)}
                    >
                      <Plus />
                    </button>
                  </div>
                  <b>{money(price(p, l.box) * l.qty)}</b>
                </div>
              </div>
            )
          })}
          <div className="pad">
            {conflict && (
              <p className="error">
                Some items exceed available stock. Reduce the quantity or switch stores.
              </p>
            )}
            <div className="between total">
              Total <strong>{money(total)}</strong>
            </div>
            <div className="seg">
              {['Card', 'Cash'].map((name, i) => (
                <button key={name} aria-pressed={method === i} onClick={() => pay(i)}>
                  {name}
                </button>
              ))}
            </div>
            <button
              className="btn lime full"
              disabled={busy || !cart.length || closed || conflict}
              onClick={() =>
                act(
                  { type: 'sale', site, method: method ? 'Cash' : 'Card', lines: cart },
                  'Sale recorded',
                )
              }
            >
              Complete sale · {money(total)}
            </button>
            <small>Demo payment · no funds collected</small>
          </div>
        </Panel>
      </div>
      {s.sales.length > 0 && (
        <Panel title="Recent receipts">
          {s.sales.slice(0, 5).map((sale) => (
            <button key={sale.id} className="row" onClick={() => show({ type: 'receipt', sale })}>
              <ReceiptText />
              {sale.id} · {stores[sale.site]}
              <b>{money(sale.total)}</b>
              <ChevronRight />
            </button>
          ))}
        </Panel>
      )}
    </>
  )
}
function Orders() {
  const { s, show, act, busy } = useShop()
  return (
    <>
      <Title
        title="Online orders"
        sub="Paid orders reserve units at one store until dispatch. Refunds release them."
      >
        <button className="btn dark" onClick={() => show({ type: 'order' })}>
          <Plus />
          Simulate order
        </button>
      </Title>
      <Panel>
        <Table cols={['Order', 'Product', 'Allocated store', 'Units', 'Paid', 'Status', '']}>
          {s.orders.map((o) => (
            <tr key={o.id}>
              <td>{o.id}</td>
              <td>
                <Product p={itemFor(s, o.sku)} />
              </td>
              <td>{stores[o.site]}</td>
              <td>{o.qty}</td>
              <td>{money(o.total)}</td>
              <td>
                <Pill tone={o.status === 'Reserved' ? 'blue' : 'green'}>{o.status}</Pill>
              </td>
              <td>
                {o.status === 'Reserved' && (
                  <div className="actions">
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() =>
                        act({ type: 'cancel', id: o.id }, 'Refund recorded and units released')
                      }
                    >
                      Refund
                    </button>
                    <button
                      className="btn compact"
                      disabled={busy}
                      onClick={() =>
                        act({ type: 'ship', id: o.id }, 'Order dispatched and on-hand stock updated')
                      }
                    >
                      Dispatch
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      <Panel title="Allocation history">
        <Events list={s.events.filter((e) => e.kind === 'Online')} />
      </Panel>
    </>
  )
}
function Settlement() {
  const { s, show } = useShop()
  const cols = ['Store', 'Card sales', 'EFTPOS', 'Cash sales', 'Cash counted', 'Variance', 'Status']
  const rows = s.registers.map((r, i) => [
    stores[i],
    ...[r.card, r.bank, r.cash, r.drawer, variance(r)].map(money),
    r.closed ? 'Settled' : difference(r) ? 'Review' : 'Matched',
  ])
  return (
    <>
      <Title
        title="Daily reconciliation"
        sub={dateLabel(s.day) + ' · Compare register sales with counted cash and terminal batches.'}
      >
        <button
          className="btn dark"
          onClick={() =>
            exportCSV('settlement', [
              cols,
              ...rows,
              ['Online sales', money(s.web)],
              ['Total sales', money(saleTotal(s))],
            ])
          }
        >
          <Download />
          Daily report
        </button>
      </Title>
      <Panel title="Registers" action={<strong>{money(saleTotal(s) - s.web)} in store</strong>}>
        <Table cols={[...cols, '']}>
          {s.registers.map((r, i) => (
            <tr key={i}>
              {rows[i].slice(0, 6).map((v, j) => (
                <td key={j} className={j === 5 && difference(r) ? 'negative' : ''}>
                  {v}
                </td>
              ))}
              <td>
                <Status r={r} />
              </td>
              <td>
                <button className="btn compact" onClick={() => show({ type: 'settle', site: i })}>
                  {r.closed ? 'View' : difference(r) ? 'Investigate' : 'Close till'}
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
      <div className="split">
        <Panel title="Daily sales">
          <div className="pad">
            {[...stores, 'Online store'].map((name, i) => {
              const amount = i === 3 ? s.web : registerTotal(s.registers[i])
              return (
                <div className="barline" key={name}>
                  <div className="between">
                    {name}
                    <b>{money(amount)}</b>
                  </div>
                  <div className="track">
                    <i style={{ width: (amount / saleTotal(s)) * 100 + '%' }} />
                  </div>
                </div>
              )
            })}
            <div className="between total">
              Total <b>{money(saleTotal(s))}</b>
            </div>
          </div>
        </Panel>
        <Panel title="Register journal">
          <Events list={s.events.filter((e) => e.kind === 'Register').slice(0, 8)} />
        </Panel>
      </div>
      {s.sales.length > 0 && (
        <Panel title="Sales this session">
          {s.sales.map((sale) => (
            <button className="row" key={sale.id} onClick={() => show({ type: 'receipt', sale })}>
              <ReceiptText />
              <div>
                {sale.id} · {stores[sale.site]}
                <small>
                  {clock(sale.time)} · {sale.method}
                </small>
              </div>
              <b>{money(sale.total)}</b>
              <ChevronRight />
            </button>
          ))}
        </Panel>
      )}
    </>
  )
}
function Integrations() {
  const { s, show, go } = useShop()
  const status = [
    'Location balances and pack conversions',
    'Product prices, reservations and dispatch',
    'Terminal payments and settlement totals',
    'Transactional order receipts',
  ]
  const icons = [Boxes, Globe, CreditCard, Mail]
  return (
    <>
      <Title
        title="Integrations"
        sub="Simulated connections use the local demo ledger. No live credentials or external messages."
      />
      <div className="integrations">
        {services.map((name, i) => {
          const Icon = icons[i]
          return (
            <Panel
              key={name}
              title={
                <>
                  <span className="tile">
                    <Icon />
                  </span>
                  {name}
                </>
              }
              action={
                <Pill tone={s.issues[i] ? 'gold' : 'green'}>{s.issues[i] ? 'Review' : 'Synced'}</Pill>
              }
            >
              <div className="pad">
                <p>{status[i]}</p>
                <div className={s.issues[i] ? 'notice' : 'note'}>
                  {s.issues[i] ||
                    [
                      numeral(totalStock(s)) + ' units across 3 stores',
                      s.items.length +
                        ' products listed · ' +
                        s.orders.filter((o) => o.status === 'Reserved').length +
                        ' orders reserved',
                      money(sum(s.registers.map((r) => r.bank))) + ' in terminal batches',
                      'Receipt queue clear',
                    ][i]}
                </div>
                <button
                  className="btn"
                  onClick={() => (s.issues[i] ? show({ type: 'retry', index: i }) : go([2, 6, 7, 9][i]))}
                >
                  {s.issues[i]
                    ? 'Review exception'
                    : ['Check stock', 'View orders', 'Reconcile payments', 'View log'][i]}
                  <ArrowRight />
                </button>
              </div>
            </Panel>
          )
        })}
      </div>
      <Panel title="Sync history">
        <Events
          list={s.events.filter((e) => ['Sync', 'Pricing', 'Online'].includes(e.kind)).slice(0, 8)}
        />
      </Panel>
    </>
  )
}
function Events({ list }) {
  return list.length ? (
    list.map((e, i) => (
      <div className="row event" key={i}>
        <History />
        <div>
          {e.text}
          <small>
            {e.kind} · {dateLabel(e.time)} · {clock(e.time)}
          </small>
        </div>
      </div>
    ))
  ) : (
    <p className="empty">No events to show.</p>
  )
}
function Activity() {
  const { s } = useShop()
  const [filter, choose] = useState(0),
    [q, search] = useState('')
  const categories = [
    'All activity',
    'Register',
    'Transfer',
    'Online',
    'Stocktake',
    'Pricing',
    'Sync',
    'Checklist',
  ]
  const list = s.events.filter(
    (e) => (!filter || categories[filter] === e.kind) && e.text.toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <>
      <Title title="Activity log" sub="Every change in the demo, newest first.">
        <button
          className="btn"
          onClick={() =>
            exportCSV('activity', [
              ['Time', 'Type', 'Details'],
              ...list.map((e) => [new Date(e.time).toISOString(), e.kind, e.text]),
            ])
          }
        >
          <Download />
          Export activity
        </button>
      </Title>
      <Panel>
        <div className="tools">
          <input
            placeholder="Search activity"
            aria-label="Search activity"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <Select label="Event type" options={categories} value={filter} set={choose} />
        </div>
        <Events list={list} />
      </Panel>
    </>
  )
}
function Guide() {
  const { s, act, go, busy } = useShop()
  const [site, choose] = useState(0)
  const guides = [
    [
      'Sell a box',
      1,
      'Search RYJ-002-B25 at Market City. Check the price, complete a card sale and verify that 25 units leave stock and the payment appears in reconciliation.',
    ],
    [
      'Replenish a store',
      2,
      'Find MON-002. Transfer 15 units from Bondi Junction to Market City. Receive the delivery in Transfers. Only receipt increases Market City stock.',
    ],
    [
      'Resolve a count variance',
      4,
      'Choose the store, count singles and full boxes, and document any difference. Check the adjustment in Activity log.',
    ],
    [
      'Test and release pricing',
      5,
      'Edit a box price. Verify the SKU and pack conversion in the staged preview. Discard a failed test or publish the approved version. Use Activity log to find the old price for a reversal.',
    ],
    [
      'Close a register',
      7,
      'Open Bondi Junction. Compare the batch with the card sales, apply the missing $48 capture and document the correction. Both tenders must match to settle.',
    ],
    [
      'Recover a sync failure',
      8,
      'Review the website price exception. Republish the catalogue price, then verify the sync history. If a real service fails repeatedly, send the SKU, store and time to the provider.',
    ],
  ]
  return (
    <>
      <Title title="Staff guide" sub="Use the checklist at each store or walk through a sample shift." />
      <div className="split">
        <Panel
          title="Shift checklist"
          action={<Select label="Store" options={stores} value={site} set={choose} />}
        >
          <div className="pad progress">
            <div className="between">
              {s.checks[site].filter(Boolean).length} of {tasks.length} complete
            </div>
            <div className="track">
              <i style={{ width: (s.checks[site].filter(Boolean).length * 100) / tasks.length + '%' }} />
            </div>
          </div>
          {tasks.map(([title, text], i) => (
            <label className="row" key={title}>
              <input
                type="checkbox"
                checked={s.checks[site][i]}
                disabled={busy}
                onChange={() => act({ type: 'task', site, index: i }, 'Checklist updated')}
              />
              <div>
                <b>{title}</b>
                <small>{text}</small>
              </div>
            </label>
          ))}
        </Panel>
        <Panel title="Practice workflows">
          {guides.map(([title, i, text]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{text}</p>
              <button className="link" onClick={() => go(i)}>
                Open {pages[i][0]} <ArrowRight />
              </button>
            </details>
          ))}
        </Panel>
      </div>
    </>
  )
}
function Modal({ m }) {
  const { s, act, go, close, show, busy } = useShop()
  const [q, search] = useState('')
  const p = itemFor(s, m.sku)
  const confirm = (title, info, button, action, message) => (
    <>
      <h2>{title}</h2>
      <p>{info}</p>
      <button disabled={busy} className="btn dark full" onClick={() => act(action, message)}>
        {button}
      </button>
    </>
  )
  switch (m.type) {
    case 'find':
      return (
        <>
          <h2>Product lookup</h2>
          <Lookup value={q} set={search} />
          {s.items
            .filter((p) => matches(p, q))
            .map((p) => (
              <button className="row" key={p.sku} onClick={() => show({ type: 'detail', sku: p.sku })}>
                <Product p={p} />
                <b>{money(p.price)}</b>
                <ChevronRight />
              </button>
            ))}
          {!s.items.some((p) => matches(p, q)) && <p>No products found.</p>}
        </>
      )
    case 'figures':
      return <DailyFigures days={m.days} />
    case 'alerts':
      return (
        <>
          <h2>Needs attention</h2>
          <Alerts />
        </>
      )
    case 'low':
      return (
        <>
          <h2>Low stock by store</h2>
          <p>Choose a product to transfer from the store with the most available units.</p>
          {shortages(s).map(({ p, i, qty }) => {
            const incoming = sum(
              pending(s)
                .filter((t) => t.sku === p.sku && t.to === i)
                .map((t) => t.qty),
            )
            return (
              <button
                className="row"
                key={p.sku + i}
                onClick={() =>
                  incoming + qty >= p.min ? go(3) : show({ type: 'send', sku: p.sku, to: i })
                }
              >
                <div>
                  <b>{p.name}</b>
                  <small>
                    {stores[i]} · {qty} free · minimum {p.min}
                  </small>
                </div>
                {incoming ? (
                  <Pill tone="blue">{incoming} inbound</Pill>
                ) : (
                  <Pill tone="gold">Transfer</Pill>
                )}
                <ChevronRight />
              </button>
            )
          })}
          {!shortages(s).length && <p className="note">Every store meets its stock minimum.</p>}
          <button className="btn full" onClick={() => go(2)}>
            View all stock
          </button>
        </>
      )
    case 'reset':
      return confirm(
        'Reset demo data?',
        'This replaces the demo ledger with the original sample shift, including the seeded orders and payment discrepancy.',
        'Reset demo',
        { type: 'reset' },
        'Original sample shift restored',
      )
    case 'retry':
      return confirm(
        services[m.index],
        s.issues[m.index] +
          (m.index === 1
            ? '. Republish the catalogue price to the simulated website.'
            : '. Retry the simulated email without creating another order.'),
        m.index === 1 ? 'Republish $79.00' : 'Retry receipt',
        { type: 'retry', index: m.index },
        'Exception resolved in preview',
      )
    case 'receive': {
      const t = m.transfer
      return confirm(
        'Receive ' + t.id + '?',
        t.qty +
          ' × ' +
          itemFor(s, t.sku).name +
          ' from ' +
          stores[t.from] +
          '. Confirm all units arrived at ' +
          stores[t.to] +
          '.',
        'Confirm receipt',
        { type: 'receive', id: t.id },
        'Transfer received · stock updated',
      )
    }
    case 'receipt': {
      const sale = m.sale
      return (
        <>
          <h2>Sale complete</h2>
          <p>
            {sale.id} · {stores[sale.site]} · {clock(sale.time)}
          </p>
          {sale.lines.map((l) => (
            <div className="between" key={l.sku}>
              <div>
                <b>
                  {l.qty} × {l.name}
                </b>
                <small>{l.sku}</small>
              </div>
              {money(l.amount)}
            </div>
          ))}
          <div className="between total">
            {sale.method}
            <b>{money(sale.total)}</b>
          </div>
          <p className="note">Stock and register totals updated. Payment simulated.</p>
          <div className="actions">
            <button className="btn" onClick={() => go(7)}>
              View settlement
            </button>
            <button className="btn dark" onClick={close}>
              Done
            </button>
          </div>
        </>
      )
    }
    case 'detail':
      return (
        <>
          <h2>{p.name}</h2>
          <p>
            {p.type} · {p.shape} · {p.origin}
          </p>
          <div className="note">
            <div className="between">
              {p.sku} · Single<b>{money(p.price)}</b>
            </div>
            <div className="between">
              {packCode(p)} · Box of {p.pack}
              <b>{money(p.box)}</b>
            </div>
            <small>
              Barcode {p.barcode} · Minimum {p.min} per store
            </small>
          </div>
          <h3>Available to sell</h3>
          {stores.map((name, i) => (
            <div className="between" key={i}>
              <span>
                {name}
                <small>
                  {p.stock[i]} on hand · {reserved(s, p.sku, i)} reserved
                </small>
              </span>
              <Pill tone={free(s, p, i) < p.min ? 'gold' : 'green'}>{free(s, p, i)} available</Pill>
            </div>
          ))}
          <div className="actions">
            <button
              className="btn"
              onClick={() =>
                show({ type: s.drafts.some((d) => d.sku === p.sku) ? 'review' : 'stage', sku: p.sku })
              }
            >
              Pricing
            </button>
            <button className="btn dark" onClick={() => show({ type: 'send', sku: p.sku })}>
              New transfer
            </button>
          </div>
        </>
      )
    case 'settle':
      return <SettleForm site={m.site} />
    case 'adjustPrices':
      return <PriceAdjustment query={m.query} />
    case 'stage':
    case 'review':
      return <PricingForm p={p} review={m.type === 'review'} />
    default:
      return <Movement m={m} />
  }
}
function Movement({ m }) {
  const { s, act, busy } = useShop()
  const [index, select] = useState(
    Math.max(
      0,
      s.items.findIndex((p) => p.sku === m.sku),
    ),
  )
  const p = s.items[index],
    send = m.type === 'send',
    count = m.type === 'count'
  const best = (item, except) =>
    [0, 1, 2].filter((i) => i !== except).sort((a, b) => free(s, item, b) - free(s, item, a))[0]
  const need = (item) => [0, 1, 2].sort((a, b) => free(s, item, a) - free(s, item, b))[0]
  const [to, destination] = useState(m.to ?? need(p)),
    [site, source] = useState(m.site ?? best(p, send ? to : -1))
  const [qty, quantity] = useState(count ? String(p.stock[site]) : send ? '15' : '1'),
    [boxes, setBoxes] = useState('0'),
    [reason, setReason] = useState('')
  const available = free(s, p, site),
    amount = Number(qty) + Number(boxes) * p.pack
  const diff = amount - p.stock[site]
  const invalid =
    (send && site === to) ||
    (!count && amount > available) ||
    (count && amount < reserved(s, p.sku, site))
  const options = stores.map((store, i) => store + ' · ' + free(s, p, i) + ' free')
  function submit(e) {
    e.preventDefault()
    act(
      { type: m.type, sku: p.sku, site, to, qty: amount, note: reason },
      send
        ? 'Transfer in transit · see Transfers to receive'
        : count
          ? 'Count posted to the stock ledger'
          : 'Payment simulated · stock reserved',
    )
  }
  return (
    <form onSubmit={submit}>
      <h2>{send ? 'New transfer' : count ? 'Count stock' : 'Simulate online order'}</h2>
      {count ? (
        <>
          <Product p={p} />
          <p>
            {stores[site]} · {p.stock[site]} on hand · {reserved(s, p.sku, site)} reserved
          </p>
        </>
      ) : (
        <>
          <Field label="Product">
            <Select
              label="Product"
              options={s.items.map((p) => p.name + ' · ' + p.sku)}
              value={index}
              set={(i) => {
                select(i)
                const dest = need(s.items[i])
                destination(dest)
                source(best(s.items[i], send ? dest : -1))
              }}
            />
          </Field>
          <Field label={send ? 'From' : 'Fulfil from'}>
            <Select label="From store" value={site} set={source} options={options} />
          </Field>
          {send && (
            <Field label="To">
              <Select label="To store" value={to} set={destination} options={options} />
            </Field>
          )}
        </>
      )}
      {count && (
        <Field label={'Full boxes of ' + p.pack}>
          <input
            type="number"
            required
            min="0"
            value={boxes}
            onChange={(e) => setBoxes(e.target.value)}
          />
        </Field>
      )}
      <Field label={count ? 'Loose units' : 'Quantity in single units'}>
        <input
          type="number"
          min={count ? 0 : 1}
          required
          value={qty}
          onChange={(e) => quantity(e.target.value)}
        />
      </Field>
      <div className={invalid ? 'notice' : 'note'}>
        {invalid
          ? count
            ? 'Count below reserved quantity. Check online orders.'
            : send && site === to
              ? 'Choose a different destination.'
              : 'Insufficient available units. Select another store or reduce quantity.'
          : count
            ? 'Counted ' + amount + ' units · variance ' + (diff > 0 ? '+' : '') + diff
            : send
              ? stores[site] +
                ' will have ' +
                (available - amount) +
                ' free. ' +
                stores[to] +
                ' will have ' +
                (free(s, p, to) + amount) +
                ' after receipt.'
              : money(amount * (p.sku === 'HOY-E02' && s.issues[1] ? 7600 : p.price)) +
                ' paid online · ' +
                (available - amount) +
                ' units left to sell'}
      </div>
      {count && diff !== 0 && (
        <Field label="Reason for variance">
          <input
            required
            maxLength="180"
            value={reason}
            placeholder="e.g. damaged unit"
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      )}
      <button className="btn dark full" disabled={invalid || busy}>
        {send ? 'Send transfer' : count ? 'Post count' : 'Reserve stock'}
      </button>
    </form>
  )
}
const cents = (value) => Math.round(Number(value) * 100)
function PriceAdjustment({ query }) {
  const { s, act, busy } = useShop()
  const [direction, setDirection] = useState(0)
  const [unit, setUnit] = useState(0)
  const [target, setTarget] = useState(0)
  const [amount, setAmount] = useState('5')
  const [search, setSearch] = useState(query)
  const [selected, setSelected] = useState([])
  const adjustment = {
    unit: unit ? 'aud' : 'percent',
    target: ['both', 'singles', 'boxes'][target],
    amount: cents(amount) * (direction ? -1 : 1),
  }
  const available = s.items.filter((p) => !s.drafts.some((d) => d.sku === p.sku))
  const visible = available.filter((p) => matches(p, search))
  const all = visible.length > 0 && visible.every((p) => selected.includes(p.sku))
  const invalid = available.find((p) => {
    if (!selected.includes(p.sku)) return false
    const next = adjustPrices(p, adjustment)
    return (
      Math.min(next.price, next.box) < 1 ||
      Math.max(next.price, next.box) > 10000000 ||
      (next.price === p.price && next.box === p.box)
    )
  })
  function toggleVisible() {
    const skus = visible.map((p) => p.sku)
    setSelected(
      all ? selected.filter((sku) => !skus.includes(sku)) : [...new Set([...selected, ...skus])],
    )
  }
  function stage() {
    act({ type: 'adjustPrices', skus: selected, ...adjustment }, 'Price changes staged for review')
  }
  return (
    <>
      <h2>Adjust prices</h2>
      <p>Choose products and preview new prices. Each change needs review before publication.</p>
      <div className="price-controls">
        <Field label="Adjustment">
          <Select
            label="Adjustment"
            value={direction}
            set={setDirection}
            options={['Increase', 'Decrease']}
          />
        </Field>
        <Field label="Method">
          <Select label="Method" value={unit} set={setUnit} options={['Percentage', 'Fixed AUD']} />
        </Field>
        <Field label={unit ? 'Amount (AUD)' : 'Amount (%)'}>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Apply to">
          <Select
            label="Apply to"
            value={target}
            set={setTarget}
            options={['Singles & boxes', 'Singles only', 'Boxes only']}
          />
        </Field>
      </div>
      <div className="between">
        <Lookup value={search} set={setSearch} />
        <button className="link" disabled={!visible.length} onClick={toggleVisible}>
          {all ? 'Deselect visible' : 'Select visible'}
        </button>
      </div>
      {s.drafts.length > 0 && <small>Products already awaiting review are excluded.</small>}
      <div className="adjust-list">
        {visible.map((p) => {
          const next = adjustPrices(p, adjustment)
          return (
            <label className="adjust-row" key={p.sku}>
              <input
                type="checkbox"
                checked={selected.includes(p.sku)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked ? [...selected, p.sku] : selected.filter((sku) => sku !== p.sku),
                  )
                }
              />
              <span>
                <b>{p.name}</b>
                <small>{p.sku}</small>
              </span>
              {target !== 2 && (
                <span>
                  <small>Single</small>
                  {money(p.price)} → <b>{money(next.price)}</b>
                </span>
              )}
              {target !== 1 && (
                <span>
                  <small>Box of {p.pack}</small>
                  {money(p.box)} → <b>{money(next.box)}</b>
                </span>
              )}
            </label>
          )
        })}
        {!visible.length && <p className="empty">No matching products available.</p>}
      </div>
      {invalid && (
        <p role="alert" className="error">
          Check {invalid.sku}. Each selected product needs a price change within $0.01 to $100,000.
        </p>
      )}
      <div className="between">
        <span>{selected.length} selected</span>
        <button
          className="btn dark"
          disabled={
            busy ||
            !selected.length ||
            !!invalid ||
            !(Number(amount) > 0) ||
            Number(amount) > 100000 ||
            !/^\d*\.?\d{0,2}$/.test(amount)
          }
          onClick={stage}
        >
          Stage for review
        </button>
      </div>
    </>
  )
}
function PricingForm({ p, review }) {
  const { s, act, busy } = useShop()
  const d = review ? s.drafts.find((d) => d.sku === p.sku) : p
  const [shape, setShape] = useState(d.shape || p.shape)
  const [single, setSingle] = useState(d.price / 100),
    [box, setBox] = useState(d.box / 100),
    [pack, setPack] = useState(d.pack),
    [checked, check] = useState(false)
  const amount = (label, value, set, step = '0.01') => (
    <Field label={label}>
      <input
        type="number"
        required
        min={step}
        step={step}
        value={value}
        onChange={(e) => set(e.target.value)}
        readOnly={review}
      />
    </Field>
  )
  function submit(e) {
    e.preventDefault()
    act(
      {
        type: review ? 'publish' : 'stage',
        sku: p.sku,
        price: cents(single),
        box: cents(box),
        pack: Number(pack),
        shape,
        checked,
      },
      review ? 'Product published to all demo channels' : 'Draft saved in Products & pricing',
    )
  }
  return (
    <form onSubmit={submit}>
      <h2>{review ? 'Review pricing' : 'Edit pricing'}</h2>
      <Product p={p} />
      <div className="formgrid">
        {amount('Single price (AUD)', single, setSingle)}
        {amount('Box price (AUD)', box, setBox)}
      </div>
      <div className="formgrid">
        {amount('Units per box', pack, setPack, '1')}
        <Field label="Classification">
          <input
            type="text"
            value={shape}
            onChange={(e) => setShape(e.target.value)}
            maxLength="48"
            required
            readOnly={review}
          />
        </Field>
      </div>
      <div className="note">
        <b>
          {review ? 'Channel preview' : 'Draft preview'} · {packCode({ ...p, pack })}
        </b>
        <p>
          {money(p.price)} → {money(cents(single))} per single
        </p>
        <p>
          {money(p.box)} → {money(cents(box))} per box of {pack}
        </p>
        {p.shape !== shape && (
          <p>
            {p.shape} → {shape}
          </p>
        )}
        <small>POS · Cin7 · Online store</small>
      </div>
      {review && (
        <label className="verify">
          <input type="checkbox" checked={checked} onChange={(e) => check(e.target.checked)} />I verified
          both prices and that one box removes {pack} units.
        </label>
      )}
      <button className="btn dark full" disabled={busy || (review && !checked)}>
        {review ? 'Publish to all channels' : 'Stage for review'}
      </button>
      {review && (
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={() => act({ type: 'discard', sku: p.sku }, 'Draft discarded')}
        >
          Discard draft
        </button>
      )}
    </form>
  )
}
function SettleForm({ site }) {
  const { s, act, busy } = useShop()
  const r = s.registers[site]
  const [bank, setBank] = useState(r.bank / 100),
    [drawer, setDrawer] = useState(r.drawer / 100),
    [note, reason] = useState('')
  const matched = cents(bank) === r.card && cents(drawer) === r.cash
  const missing = site === 1 && r.card - r.bank === 4800
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        act(
          { type: 'settle', site, bank: cents(bank), drawer: cents(drawer), note },
          matched ? 'Till settled' : 'Variance saved for review',
        )
      }}
    >
      <h2>{stores[site]}</h2>
      <p>
        {dateLabel(s.day)} · {money(registerTotal(r))} in register sales
      </p>
      <div className="formgrid">
        <Field label={'EFTPOS · expected ' + money(r.card)}>
          <input
            readOnly={r.closed}
            required
            type="number"
            step=".01"
            min="0"
            value={bank}
            onChange={(e) => setBank(e.target.value)}
          />
        </Field>
        <Field label={'Cash · expected ' + money(r.cash)}>
          <input
            readOnly={r.closed}
            required
            type="number"
            step=".01"
            min="0"
            value={drawer}
            onChange={(e) => setDrawer(e.target.value)}
          />
        </Field>
      </div>
      <div className={matched ? 'note' : 'notice'}>
        <b>{matched ? (r.closed ? 'Register settled' : 'Both tenders match') : 'Review variance'}</b>
        <p>
          Card {money(cents(bank) - r.card)} · Cash {money(cents(drawer) - r.cash)}
        </p>
      </div>
      {missing && cents(bank) === r.bank && (
        <div className="callout">
          <CreditCard />
          <div>
            <b>Late capture · EFT-2086</b>
            <p>A $48.00 card payment was captured after the simulated terminal batch.</p>
            <button
              type="button"
              className="link"
              onClick={() => {
                setBank(r.card / 100)
                reason('Matched late capture EFT-2086 for $48.00')
              }}
            >
              Apply missing $48.00 <ArrowRight />
            </button>
          </div>
        </div>
      )}
      {!r.closed && (
        <>
          <Field label="Settlement note">
            <input
              value={note}
              maxLength="180"
              placeholder="Required for corrections"
              onChange={(e) => reason(e.target.value)}
              required={cents(bank) !== r.bank || cents(drawer) !== r.cash}
            />
          </Field>
          <button className="btn dark full" disabled={busy}>
            {matched ? 'Settle register' : 'Save for review'}
          </button>
        </>
      )}
    </form>
  )
}
createRoot(document.getElementById('root')).render(<App />)
