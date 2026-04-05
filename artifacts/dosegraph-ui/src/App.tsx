import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";

// Pages
import { Dashboard } from "@/pages/dashboard";
import { DrugLibrary } from "@/pages/drug-library";
import Prototype from "@/pages/prototype";
import ProfileViewer from "@/pages/profile-viewer";
import LogDose from "@/pages/log-dose";
import Account from "@/pages/account";
import SampleData from "@/pages/sample-data";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/drugs" component={DrugLibrary} />
      <Route path="/prototype" component={Prototype} />
      <Route path="/profiles" component={ProfileViewer} />
      <Route path="/log" component={LogDose} />
      <Route path="/account" component={Account} />
      <Route path="/sample-data" component={SampleData} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
      <Toaster 
        position="top-right"
        toastOptions={{
          className: '!rounded-xl !shadow-lg !font-sans !text-sm !font-semibold',
          style: {
            background: 'hsl(var(--card))',
            color: 'hsl(var(--foreground))',
            border: '1px solid hsl(var(--border))',
          },
          success: {
            iconTheme: {
              primary: 'hsl(var(--success))',
              secondary: 'white',
            },
          },
          error: {
            iconTheme: {
              primary: 'hsl(var(--destructive))',
              secondary: 'white',
            },
          },
        }} 
      />
    </QueryClientProvider>
  );
}

export default App;
