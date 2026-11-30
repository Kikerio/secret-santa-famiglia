import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { ToastProvider } from '@/components/UI';
import SWRegister from '@/components/SWRegister';
import Aurora from '@/components/Aurora';
import ViewportFix from '@/components/ViewportFix';

// Tema dell'app: 'light' (chiaro) oppure 'dark' (scuro)
const THEME = 'light';
const BG = THEME === 'dark' ? '#000000' : '#FBF7F4';

export const metadata = {
  title: 'Secret Santa di Famiglia',
  description: 'Il Secret Santa della nostra famiglia: estrazione segreta, wishlist e Santa Mail.',
  manifest: '/manifest.json',
  applicationName: 'Secret Santa',
  appleWebApp: { capable: true, title: 'Secret Santa', statusBarStyle: THEME === 'dark' ? 'black-translucent' : 'default' },
  icons: {
    icon: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: BG,
};

export default function RootLayout({ children }) {
  return (
    <html lang="it" data-theme={THEME}>
      <body>
        <Aurora />
        <ViewportFix />
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
        <SWRegister />
      </body>
    </html>
  );
}
