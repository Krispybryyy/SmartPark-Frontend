import { Link, useLocation } from "react-router-dom";
import { Bell, Menu, Clock, Calendar, Sun, Moon } from "lucide-react";
import logo from "@/assets/smartpark - favicon.svg";
import { useState, useEffect } from "react";
import type { User } from "@/pages/auth/api/authApi";
import NotificationsDropdown from "@/pages/guard/NotificationsDropdown";
import { getGuardNotifications } from "@/api/notificationApi";
import { UserAvatar } from "@/components/UserAvatar";

interface GuardHeaderProps {
  onToggleSidebar: () => void;
}

export function GuardHeader({ onToggleSidebar }: GuardHeaderProps) {
  const location = useLocation();
  const isProfileActive = location.pathname === "/guard/profile" || location.pathname === "/profile";

  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem("theme") === "dark";
  });

  // State para sa Notifications Pop-up Dropdown
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Dynamic user state from localStorage
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });

  // Live Manila Time & Date State
  const [currentDateTime, setCurrentDateTime] = useState(new Date());

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [isDarkMode]);

  // Listen to profile updates and storage events
  useEffect(() => {
    const updateUserState = () => {
      const stored = localStorage.getItem("user");
      if (stored) {
        try {
          setUser(JSON.parse(stored));
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener("storage", updateUserState);
    window.addEventListener("userProfileUpdated", updateUserState);
    window.addEventListener("profileImageUpdated", updateUserState);

    return () => {
      window.removeEventListener("storage", updateUserState);
      window.removeEventListener("userProfileUpdated", updateUserState);
      window.removeEventListener("profileImageUpdated", updateUserState);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Fetch live unread count and listen for updates with caching
  useEffect(() => {
    let isMounted = true;
    let cacheTimeout: ReturnType<typeof setTimeout> | null = null;

    // Cache key and TTL (5 minutes)
    const CACHE_KEY = "guardNotificationsCache";
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

    async function loadUnreadCount(forceRefresh = false) {
      try {
        // Check cache first
        if (!forceRefresh) {
          const cached = localStorage.getItem(CACHE_KEY);
          if (cached) {
            try {
              const { count, timestamp } = JSON.parse(cached);
              const age = Date.now() - timestamp;
              if (age < CACHE_TTL) {
                if (isMounted) {
                  setUnreadCount(count);
                }
                // Schedule cache refresh
                const remainingTime = CACHE_TTL - age;
                cacheTimeout = setTimeout(() => loadUnreadCount(true), remainingTime);
                return;
              }
            } catch {
              // Invalid cache, proceed to fetch
            }
          }
        }

        // Fetch from API
        const res = await getGuardNotifications({ limit: 1 });
        if (isMounted && res.success) {
          const count = res.unreadCount || 0;
          setUnreadCount(count);
          
          // Update cache
          localStorage.setItem(CACHE_KEY, JSON.stringify({
            count,
            timestamp: Date.now(),
          }));

          // Schedule next refresh
          cacheTimeout = setTimeout(() => loadUnreadCount(true), CACHE_TTL);
        }
      } catch {
        // On error, keep existing count
      }
    }

    loadUnreadCount();

    const handleUpdate = () => {
      // Force refresh on manual update
      if (cacheTimeout) clearTimeout(cacheTimeout);
      loadUnreadCount(true);
    };

    window.addEventListener("guardNotificationsUpdated", handleUpdate);
    window.addEventListener("focus", handleUpdate);
    
    return () => {
      isMounted = false;
      if (cacheTimeout) clearTimeout(cacheTimeout);
      window.removeEventListener("guardNotificationsUpdated", handleUpdate);
      window.removeEventListener("focus", handleUpdate);
    };
  }, []);

  const dateString = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(currentDateTime);

  const timeString = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: true,
  }).format(currentDateTime);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md px-4 sm:px-6 transition-colors duration-300">
      <div className="flex h-full items-center justify-between">
        
        {/* Left Side: Logo */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:text-white transition-all cursor-pointer"
            aria-label="Toggle Sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/guard" className="flex items-center gap-3 group">
            <div className="relative flex items-center justify-center p-1.5 rounded-xl bg-white border border-slate-200/80 dark:border-slate-700/80 shadow-xs group-hover:scale-105 transition-transform">
                <img src={logo} alt="SmartPark Logo" className="h-7 w-auto object-contain rounded-md" />
            </div>
            <div className="flex flex-col">
              <span className="font-poppins text-base font-extrabold tracking-wider text-slate-900 dark:text-white group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                SMARTPARK
              </span>
              <span className="text-[9px] font-semibold tracking-widest text-slate-400 dark:text-slate-500 uppercase -mt-1">
                Guard Portal
              </span>
            </div>
          </Link>
        </div>

        {/* Right Side */}
        <div className="flex items-center gap-3 sm:gap-5 relative">
          
          {/* Petsa at Oras */}
          <div className="hidden md:flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/50 text-slate-600 dark:text-slate-300 text-xs">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-poppins font-medium tracking-tight">{dateString}</span>
            </div>
            <span className="h-3 w-px bg-slate-300 dark:bg-slate-700"></span>
            <div className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-poppins font-bold tracking-tight">{timeString}</span>
            </div>
          </div>

          {/* Notification Bell Button & Pop-up Dropdown Wrapper */}
          <div className="relative">
            <button 
              type="button"
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className={`relative p-2.5 rounded-xl transition-all cursor-pointer inline-flex items-center justify-center ${
                isNotificationsOpen
                  ? "bg-[#0053CC] text-white shadow-md shadow-blue-600/30"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              }`}
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className={`absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full text-[10px] font-bold transition-all shadow-xs ${
                  isNotificationsOpen
                    ? "bg-white text-[#0053CC]"
                    : "bg-[#0053CC] dark:bg-blue-600 text-white shadow-blue-500/40 ring-2 ring-white dark:ring-slate-950"
                }`}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {/* Pop-up Notifications Dropdown */}
            <NotificationsDropdown 
              isOpen={isNotificationsOpen} 
              onClose={() => setIsNotificationsOpen(false)} 
            />
          </div>

          {/* Theme Toggle Button */}
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="p-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
            aria-label="Toggle Theme"
          >
            {isDarkMode ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-slate-600" />
            )}
          </button>

          <span className="h-6 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block"></span>

          {/* Profile Link na may dynamic data mula sa localStorage / user state */}
          <Link 
            to="/guard/profile" 
            className={`flex items-center gap-3 group rounded-xl p-1 sm:pr-2.5 transition-all ${
              isProfileActive 
                ? "bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 shadow-xs" 
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/60"
            }`}
          >
            <div className="relative">
              <UserAvatar
                src={user?.avatar}
                alt="Guard Profile"
                className="h-9 w-9 rounded-xl border-2 border-slate-200 dark:border-slate-700 shadow-xs group-hover:border-[#0053CC] transition-colors"
              />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900"></span>
            </div>

            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-[#0053CC] dark:group-hover:text-blue-400 transition-colors">
                {user?.firstName ? `${user.firstName} ${user.lastName || ""}` : "Guard User"}
              </span>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Guard
              </span>
            </div>
          </Link>

        </div>
      </div>
    </header>
  );
}