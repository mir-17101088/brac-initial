import {
  createContext,
  createElement,
  useContext,
  type AnchorHTMLAttributes,
  type ComponentType,
  type ReactNode,
  type Ref,
} from 'react';

/** What an in-app link component receives: anchor attributes, an `href` and a ref. */
export type LinkComponentProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  ref?: Ref<HTMLAnchorElement> | undefined;
};
export type LinkComponent = ComponentType<LinkComponentProps>;

function PlainAnchor({ children, ...rest }: LinkComponentProps) {
  return <a {...rest}>{children}</a>;
}

const LinkContext = createContext<LinkComponent>(PlainAnchor);

/**
 * Lets the shell route ui links without ui importing the router (ARCHITECTURE §2: ui imports
 * only lib, i18n and styles). F9 wraps the app once:
 *
 *   const RouterAnchor: LinkComponent = ({ href, ...rest }) => <Link to={href} {...rest} />;
 *   <LinkProvider component={RouterAnchor}>…</LinkProvider>
 *
 * Without a provider, Button/IconButton/TextLink render a plain `<a href>`. External links
 * (`external`) always render a plain anchor that opens a new tab.
 */
export function LinkProvider({
  component,
  children,
}: {
  component: LinkComponent;
  children: ReactNode;
}) {
  return <LinkContext.Provider value={component}>{children}</LinkContext.Provider>;
}

/** The anchor component for in-app links (the provider's, or a plain `<a>`). */
export function useLinkComponent(): LinkComponent {
  return useContext(LinkContext);
}

/**
 * An in-app link through the provider's component. The component comes from context (set
 * once at the app root), so it is stable across renders; `createElement` keeps the
 * static-components lint from reading the hook result as a component made during render.
 */
export function AppLink(props: LinkComponentProps) {
  return createElement(useContext(LinkContext), props);
}

export { PlainAnchor };
