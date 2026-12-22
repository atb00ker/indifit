import path from "@web/routes/path";
import type { IconType } from "react-icons";
import { LuNewspaper, LuPlus, LuScanBarcode, LuSearch } from "react-icons/lu";
import { NavLink } from "react-router-dom";

const TABS: [to: string, label: string, Icon: IconType][] = [
  [path.home, "Search", LuSearch],
  [path.scan, "Scan", LuScanBarcode],
  [path.reports, "Reports", LuNewspaper],
  [path.contribute, "Contribute", LuPlus],
];

/** The main pages, in reach of a thumb. */
export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end={to === path.home}
          className="group flex flex-col items-center gap-0.5 py-1.5 text-xs text-muted aria-[current=page]:font-semibold aria-[current=page]:text-ink"
        >
          <span className="flex h-8 w-14 items-center justify-center rounded-2xl text-xl group-aria-[current=page]:bg-active">
            <Icon aria-hidden />
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
