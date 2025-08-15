import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import { AuthProvider } from "./hooks/use-auth";
import { ProtectedRoute } from "./lib/protected-route";
import AdminDashboard from "./pages/admin/dashboard";
import StaffEnroll from "./pages/staff/enroll";
import StaffAnnouncements from "./pages/staff/announcements";

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/staff/enroll" component={StaffEnroll} />
      <Route path="/staff/announcements" component={StaffAnnouncements} />
      <ProtectedRoute path="/admin" component={AdminDashboard} />
      <Route path="/" component={() => {
        // Redirect based on path
        if (window.location.pathname === '/') {
          window.location.href = "/staff/announcements";
        }
        return null;
      }} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;