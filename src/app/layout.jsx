import '@fontsource-variable/geist/index.css'
import '../playground.css'
import '../app.css'

export const metadata = {
  title: 'Sydney Cigar House Â· Retail & Inventory',
  description: 'Sydney Cigar House retail workspace for stock, sales and store operations.',
  icons: { icon: '/sydney-cigar-house.svg' },
  other: {
    'page-type': 'software',
    'site-kind': 'software',
  },
}

export const viewport = { themeColor: '#191c19' }

export default function RootLayout({ children }) {
  return (
    <html lang="en-AU" data-type="software">
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  )
}
