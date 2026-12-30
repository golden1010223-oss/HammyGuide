// Visual age in the game, not a clinical growth chart. Interpolate the
// length (not weight) between the first, second and third month marks.
export function sizeAt(points){
  const p=Math.max(0,Math.min(70,Number(points)||0))
  return p<31 ? .56+.26*p/31 : .82+.18*(p-31)/39
}
export function monthSize(month){
  return sizeAt(month>=3?70:month>=2?31:0)
}
