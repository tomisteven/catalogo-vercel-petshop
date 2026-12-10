import { useEffect } from "react";
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { ClipboardList, FileText, Package, Settings } from "lucide-react";
import { DataProvider, useData } from "./context";
import { Logo, Spinner, ToastProvider } from "./components/ui";
import { CatalogPage } from "./pages/CatalogPage";
import { OrdersPage } from "./pages/OrdersPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { PdfPage } from "./pages/PdfPage";
import { SettingsPage } from "./pages/SettingsPage";
import { PrintCatalogPage } from "./pages/PrintCatalogPage";
import { LoginPage } from "./pages/LoginPage";

const NAV = [
  { to: "/", label: "Catálogo", icon: Package, end: true },
  { to: "/orders", label: "Pedidos", icon: ClipboardList, end: false },
  { to: "/pdf", label: "PDF", icon: FileText, end: true },
  { to: "/settings", label: "Ajustes", icon: Settings, end: true },
];

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior }); }, [pathname]);
  return null;
}

function Layout() {
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <Link to="/" className="brand"><Logo compact /></Link>
          <nav className="desktop-nav" aria-label="Principal">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `desktop-nav__link ${isActive ? "is-active" : ""}`}>
                <n.icon size={17} /> {n.label}
              </NavLink>
            ))}
          </nav>
          <span className="topbar__badge">Mayorista</span>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Principal">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `bottom-nav__item ${isActive ? "is-active" : ""}`}>
            <n.icon size={21} strokeWidth={2} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function AppRoutes() {
  const { authRequired, loading } = useData();
  if (loading) {
    return <div className="app-splash"><Spinner size={28} /></div>;
  }
  if (authRequired) return <LoginPage />;
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/imprimir" element={<PrintCatalogPage />} />
        <Route element={<Layout />}>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/pdf" element={<PdfPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<CatalogPage />} />
        </Route>
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <DataProvider>
          <AppRoutes />
        </DataProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
