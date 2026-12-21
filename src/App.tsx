import { BrowserRouter, Route, Routes } from "react-router-dom";
import { DefaultProviders } from "./components/providers/default.tsx";
import AppLayout from "./components/app-layout.tsx";
import Index from "./pages/Index.tsx";
import TeamPage from "./pages/team/page.tsx";
import MenuPage from "./pages/menu/page.tsx";
import TablesPage from "./pages/tables/page.tsx";
import OrderPage from "./pages/orders/page.tsx";
import InventoryPage from "./pages/inventory/page.tsx";
import EventsPage from "./pages/events/page.tsx";
import EventMonitorPage from "./pages/events/monitor/page.tsx";
import BillOutsPage from "./pages/bill-outs/page.tsx";
import NotFound from "./pages/NotFound.tsx";

export default function App() {
  return (
    <DefaultProviders>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Index />} />
            <Route path="/team" element={<TeamPage />} />
            <Route path="/menu" element={<MenuPage />} />
            <Route path="/tables" element={<TablesPage />} />
            <Route path="/orders/:orderId" element={<OrderPage />} />
            <Route path="/bill-outs" element={<BillOutsPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/:eventId" element={<EventMonitorPage />} />
          </Route>
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </DefaultProviders>
  );
}
