/**
 * Returns the `src` and `srcSet` of a photo that shows at `width` by `height`
 * pixels. Without a `height`, the photo is square. The browser picks the file
 * that fits its screen. Change this function to use the image service of your
 * app.
 */
export function getPhoto(id: string, width: number, height = width) {
  const getUrl = (scale: number) =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&crop=faces&w=${width * scale}&h=${height * scale}`;
  return {
    src: getUrl(1),
    srcSet: `${getUrl(1)} 1x, ${getUrl(2)} 2x, ${getUrl(3)} 3x`,
  };
}
