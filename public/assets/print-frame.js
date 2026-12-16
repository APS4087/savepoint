// The paper, portrait and widescreen layouts all crop the same artwork
// differently. Move the mask independently of the full-resolution print.
export function cover(image, width, height, ratio) {
  const [x,y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat);
  const w = Math.max(width,height*ratio);
  const h = w/ratio;
  return {w,h,x:(width-w)*x/100,y:(height-h)*y/100};
}
