import * as React from "react";
import { Link, useLocation } from "wouter";
import { Activity, Pill, LayoutDashboard, FlaskConical, LineChart, ClipboardList, UserCircle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/drugs", label: "Drug Library", icon: Pill },
    { href: "/prototype", label: "Dose Prototype", icon: FlaskConical },
    { href: "/log", label: "Log Dose", icon: ClipboardList },
    { href: "/profiles", label: "Profile Viewer", icon: LineChart },
    { href: "/account", label: "Account", icon: UserCircle },
    { href: "/sample-data", label: "Sample Data", icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-72 bg-white border-r border-border/50 flex-shrink-0 flex flex-col">
        <div className="p-6 md:p-8 flex items-center gap-3">
          <div className="bg-primary/10 p-2.5 rounded-2xl">
            <Activity className="h-6 w-6 text-primary" strokeWidth={2.5} />
          </div>
          <span className="font-display text-xl font-bold text-foreground tracking-tight">
            DoseGraph
          </span>
        </div>
        
        <nav className="flex-1 px-4 md:px-6 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-4 py-3.5 rounded-xl font-semibold transition-all duration-200",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-6 md:p-8 mt-auto">
          <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-100">
            <h4 className="font-display font-semibold text-blue-900 text-sm">Clinical Precision</h4>
            <p className="text-xs text-blue-700/80 mt-1">
              Visualize max dose boundaries to ensure patient safety.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen overflow-hidden relative">
        <div className="absolute top-0 left-0 right-0 h-96 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none -z-10" />
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-10 lg:p-12">
          {children}
        </div>
      </main>
    </div>
  );
}
