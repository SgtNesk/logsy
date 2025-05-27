import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import App from "./pages/Home";
import Vehicles from "./pages/Vehicles";
import VehicleDetail from "./pages/VehicleDetail";
import UsersAdmin from "./pages/UsersAdmin";
import Warehouse from "./pages/Warehouse"; 
import RoutesPage from "./pages/Routes";

import RequireAuth from "./components/RequireAuth";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <RequireAuth>
              <App />
            </RequireAuth>
          }
        />
        <Route
          path="/vehicles"
          element={
            <RequireAuth>
              <Vehicles />
            </RequireAuth>
          }
        />
        <Route
          path="/vehicles/:plate"
          element={
            <RequireAuth>
              <VehicleDetail />
            </RequireAuth>
          }
        />
        <Route path="/warehouse" element={<Warehouse />} />
        <Route path="/routes" element={<RoutesPage />} />
        <Route
          path="/admin/users"
          element={
            <RequireAuth>
              <UsersAdmin />
            </RequireAuth>
          }
        />
        <Route path="/login" element={<Login />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
