/** @type {NonNullable<import("next").NextConfig["redirects"]>} */
export async function redirects() {
  return [
    {
      source: "/examples/combobox-matches",
      destination: "/examples/combobox-filtering",
      permanent: true,
    },
    {
      source: "/examples/menu-bar",
      destination: "/components/menubar",
      permanent: true,
    },
    {
      source: "/tags/new",
      destination: "/tags/plus",
      permanent: true,
    },
    {
      source: "/tags/framer-motion",
      destination: "/tags/motion",
      permanent: true,
    },
    {
      source: "/tags/solid-2",
      destination: "/tags/solid",
      permanent: true,
    },
  ];
}
