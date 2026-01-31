import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Vehicles from "./pages/Vehicles";
import VehicleDetail from "./pages/VehicleDetail";
import UsersAdmin from "./pages/UsersAdmin";
import Warehouse from "./pages/Warehouse"; 
import RoutesPage from "./pages/Routes";
import RouteDetail from "./pages/RouteDetail";
import MyDeliveries from "./pages/MyDeliveries";
import Employees from "./pages/Employees";
import EmployeeDetail from "./pages/EmployeeDetail";
import Report from "./pages/Report";

import RequireAuth from "./components/RequireAuth";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Public route */}
        <Route path="/login" element={<Login />} />

        {/* Dashboard (all authenticated users) */}
        <Route
          path="/"
          element={
            <RequireAuth>
              <Home />
            </RequireAuth>
          }
        />

        {/* Reports route */}
        <Route
          path="/reports"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher"]}>
              <Report />
            </RequireAuth>
          }
        />

        {/* Driver-only routes */}
        <Route
          path="/my-deliveries"
          element={
            <RequireAuth allowedRoles={["Driver"]}>
              <MyDeliveries />
            </RequireAuth>
          }
        />

        {/* Admin/Dispatcher routes */}
        <Route
          path="/vehicles"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher"]}>
              <Vehicles />
            </RequireAuth>
          }
        />
        <Route
          path="/vehicles/:plate"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher"]}>
              <VehicleDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/warehouse"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher"]}>
              <Warehouse />
            </RequireAuth>
          }
        />
        <Route
          path="/routes"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher"]}>
              <RoutesPage />
            </RequireAuth>
          }
        />
        <Route
          path="/routes/:id"
          element={
            <RequireAuth allowedRoles={["Admin", "Dispatcher", "Driver"]}>
              <RouteDetail />
            </RequireAuth>
          }
        />

        {/* Admin-only routes */}
        <Route
          path="/admin/users"
          element={
            <RequireAuth allowedRoles={["Admin"]}>
              <UsersAdmin />
            </RequireAuth>
          }
        />

        {/* Employees routes */}
        <Route
          path="/employees"
          element={
            <RequireAuth allowedRoles={["Admin"]}>
              <Employees />
            </RequireAuth>
          }
        />
        <Route
          path="/employees/me"
          element={
            <RequireAuth allowedRoles={["Admin", "Driver", "Dispatcher"]}>
              <EmployeeDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/employees/:id"
          element={
            <RequireAuth allowedRoles={["Admin", "Driver", "Dispatcher"]}>
              <EmployeeDetail />
            </RequireAuth>
          }
        />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
