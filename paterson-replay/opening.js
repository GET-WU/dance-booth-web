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
export function driveLayout(discWidth,height){
 const unit=discWidth*1.055/3.77;
 return {unit,slotY:height-Math.min(height*.19,unit*1.42)};
}
// Ease down to the slot, pause with half of the disc visible, then engage the drive.
export function insertionPose(ms){
 return {align:ramp(ms,0,360),hand:ramp(ms,0,1120),motor:ramp(ms,1380,1910)};
}

// Positions in one rigid local plane, read left to right in each row.
export const memoryGrid=[
 [-2.04,.94,.055],[0,1.32,-.045],[2.02,.73,-.075],
 [-2.11,-1.31,-.055],[-.08,-.99,.045],[1.97,-1.55,-.035]
];

export function artworkURL(url){
 return /^(?:\.\/)?art\//.test(url)?url+'?v=8.1':url;
}
