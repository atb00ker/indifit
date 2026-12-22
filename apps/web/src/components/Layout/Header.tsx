import { fromHere } from "@web/auth/guards";
import { isAdministrator, isModerator, useSession, useSignOut, useUser } from "@web/auth/session";
import { ButtonLink } from "@web/components/Button/Button";
import { Logo } from "@web/components/Layout/Logo";
import { Menu } from "@web/components/Menu/Menu";
import path, { addProductPath } from "@web/routes/path";
import { LuPlus } from "react-icons/lu";
import { Link, NavLink, useLocation } from "react-router-dom";

function Tab({ to, children, also }: { to: string; children: string; also?: string }) {
  const { pathname } = useLocation();
  const within = also !== undefined && pathname.startsWith(also);
  return (
    <NavLink
      to={to}
      end={to === path.home}
      className={({ isActive }) =>
        `flex h-full items-center border-b-3 px-3.5 pt-[3px] text-[0.9375rem] ${
          isActive || within
            ? "border-ink font-semibold"
            : "border-transparent text-muted hover:text-ink"
        }`
      }
    >
      {children}
    </NavLink>
  );
}

function Account() {
  const session = useSession();
  const signOut = useSignOut();
  const location = useLocation();
  if (session.status === "loading") return null;
  if (session.status !== "signed-in") {
    // The way back leads to the page the person looked at, not to a sign-in screen.
    const state = location.pathname === path.signIn ? location.state : fromHere(location);
    return (
      <ButtonLink to={path.signIn} state={state}>
        Sign In
      </ButtonLink>
    );
  }
  const { user } = session;
  return (
    <div className="flex items-center gap-1 md:border-l md:border-line md:pl-2.5">
      <Link
        to={path.settings}
        title="Settings"
        className="flex min-h-11 items-center gap-2 rounded-md px-1 hover:underline"
      >
        <span
          aria-hidden
          className="flex size-8 items-center justify-center rounded-full bg-active font-bold"
        >
          {user.displayName.charAt(0).toUpperCase()}
        </span>
        <span className="max-w-32 truncate text-[0.9375rem] max-lg:sr-only">
          {user.displayName}
        </span>
      </Link>
      <Menu label="More">
        <Link className="menu-item" to={path.settings}>
          Settings
        </Link>
        <Link className="menu-item" to={path.contribute}>
          My Submissions
        </Link>
        {isModerator(user) ? (
          <Link className="menu-item md:hidden" to={path.review}>
            Review
          </Link>
        ) : null}
        {isAdministrator(user) ? (
          <Link className="menu-item" to={path.people}>
            People
          </Link>
        ) : null}
        <hr className="my-1.5 border-line" />
        <button type="button" className="menu-item" onClick={() => void signOut()}>
          Sign Out
        </button>
      </Menu>
    </div>
  );
}

export function Header() {
  const user = useUser();
  return (
    <header className="sticky top-0 z-20 border-b-2 border-ink bg-surface">
      <div className="page flex h-[3.75rem] items-center gap-2 md:gap-5">
        <Link to={path.home} className="flex items-center gap-2.5">
          <Logo className="size-8" />
          <span className="text-2xl font-bold tracking-tight">Indifit</span>
        </Link>
        <nav aria-label="Main" className="-mb-0.5 hidden h-full md:flex">
          <Tab to={path.home} also="/products">
            Search
          </Tab>
          <Tab to={path.reports}>Reports</Tab>
          <Tab to={path.contribute}>Contribute</Tab>
          {isModerator(user) ? <Tab to={path.review}>Review</Tab> : null}
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <ButtonLink
            to={addProductPath()}
            variant="primary"
            icon={<LuPlus aria-hidden />}
            className="max-md:hidden"
          >
            Add Product
          </ButtonLink>
          <Account />
        </div>
      </div>
    </header>
  );
}
