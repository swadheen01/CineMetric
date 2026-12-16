/**
 * Icon helper. All icons live in one external sprite (assets/icons.svg).
 * The URL is resolved from this module's own location, so icons work from any page depth (/, /account/, /tests/).
 */
export const ICON_SPRITE = new URL("../assets/icons.svg", import.meta.url).pathname;

export const iconHref = (name) => `${ICON_SPRITE}#i-${name}`;

export const icon = (name, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="${iconHref(name)}"/></svg>`;
