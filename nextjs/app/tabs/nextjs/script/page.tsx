export default function Page() {
  return `for (const link of document.links) {
  link.title = link.href;
}`;
}
