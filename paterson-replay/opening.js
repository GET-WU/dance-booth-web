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

// Pixel coordinates, shared by the perspective scene and its baked counterpart.
export function driveLayout(width,height){
 const unit=Math.min(width*.96/4.38,height*.27,135);
 return {unit,slotY:height-Math.min(height*.19,unit*1.42)};
}
// Ease down to the slot, pause with half of the disc visible, then engage the drive.
export function insertionPose(ms){
 return {align:ramp(ms,0,360),hand:ramp(ms,0,1120),motor:ramp(ms,1380,1910)};
}
