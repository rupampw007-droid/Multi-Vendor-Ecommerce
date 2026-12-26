import Header from '@/shared/widgets/header/header';
import './global.css';
import { Metadata } from 'next';
import '@fontsource/poppins/latin-100.css';
import '@fontsource/poppins/latin-300.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-900.css';
import '@fontsource/roboto/latin-100.css';
import '@fontsource/roboto/latin-300.css';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/latin-900.css';
import Providers from './provider';

export const metadata: Metadata = {
  title: 'Eshop',
  description: 'Eshop',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
        <Header />
        {children}
        </Providers>
      </body>
    </html>
  );
}
