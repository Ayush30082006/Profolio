// One icon family for the whole app: Phosphor, outline ("regular") style, as the design system asks.
// Icons sit next to visible text, so they are hidden from screen readers; icon-only buttons carry an aria-label.
export function Ic({ i: Icon, ...props }) {
  return <Icon className="ic" aria-hidden="true" focusable="false" {...props} />;
}
