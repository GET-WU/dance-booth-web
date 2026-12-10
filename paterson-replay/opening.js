// All views use the same hinge, booklet close-up, release and lift timings.
export const openingMs=5400;
function ramp(phase,start,end){
 const t=Math.max(0,Math.min(1,(phase-start)/(end-start)));
 return t*t*(3-2*t);
}
export function openingPose(phase){
 return {
  lid:ramp(phase,0,.22),
  spread:ramp(phase,0,.23),
  focus:ramp(phase,.17,.33)*(1-ramp(phase,.69,.84)),
  release:ramp(phase,.835,.91),
  float:ramp(phase,.91,1)
 };
}

// Ease down until the spindle reaches the lower screen edge, then engage the drive.
export function insertionPose(ms){
 return {align:ramp(ms,0,360),hand:ramp(ms,0,1120),motor:ramp(ms,1380,1910)};
}
