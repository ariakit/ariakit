/**
 * Returns the `src` and `srcSet` of a square photo that shows at `size` pixels.
 * The browser picks the file that fits its screen. Change this function to use
 * the image service of your app.
 */
export function getPhoto(id: string, size: number) {
  const getUrl = (width: number) =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=${width}&h=${width}`;
  return {
    src: getUrl(size),
    srcSet: `${getUrl(size)} 1x, ${getUrl(size * 2)} 2x, ${getUrl(size * 3)} 3x`,
  };
}
