// Eye-contact tracking with MediaPipe Face Landmarker, 100% in the browser.
// The camera picture is analysed on the device; no image or video is ever uploaded.
//
// How it works (simple words):
//  1. MediaPipe finds the face and returns a 4x4 "transformation matrix" = how the head is rotated.
//  2. From that matrix we compute yaw (turning left/right) and pitch (looking up/down) in degrees.
//  3. It also returns "blendshapes": numbers 0-1 for eye movements (e.g. eyeLookOutLeft).
//  4. Eye contact = head turned less than 20° AND eyes not looking strongly to the side.
import type { AttentionSummary } from '../../shared/types';

const MEDIAPIPE_VERSION = '1.2.3';
const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export const MAX_HEAD_ANGLE = 20; // degrees
export const MAX_EYE_LOOK = 0.55; // blendshape score

/** Head rotation from a column-major 4x4 matrix, in degrees. */
export function headPose(m: number[]): { yaw: number; pitch: number } {
  // Rotation part, row-major view: r[row][col] = m[col * 4 + row]
  const r = (row: number, col: number) => m[col * 4 + row];
  const yaw = Math.atan2(-r(2, 0), Math.hypot(r(2, 1), r(2, 2)));
  const pitch = Math.atan2(r(2, 1), r(2, 2));
  return { yaw: (yaw * 180) / Math.PI, pitch: (pitch * 180) / Math.PI };
}

const SIDE_LOOKS = ['eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookInLeft', 'eyeLookInRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight'];

/** Is this one camera frame "looking at the camera"? */
export function isEyeContact(matrix: number[] | null, blendshapes: { categoryName: string; score: number }[] = []): boolean {
  if (!matrix) return false;
  const { yaw, pitch } = headPose(matrix);
  if (Math.abs(yaw) > MAX_HEAD_ANGLE || Math.abs(pitch) > MAX_HEAD_ANGLE) return false;
  return !blendshapes.some((b) => SIDE_LOOKS.includes(b.categoryName) && b.score > MAX_EYE_LOOK);
}

/** Collects frames and turns them into percentages. */
export class AttentionCounter {
  samples = 0;
  facePresent = 0;
  eyeContact = 0;

  add(face: boolean, contact: boolean) {
    this.samples++;
    if (face) this.facePresent++;
    if (face && contact) this.eyeContact++;
  }

  summary(): AttentionSummary {
    if (this.samples < 10) return { facePresentPct: null, eyeContactPct: null, samples: this.samples };
    return {
      facePresentPct: Math.round((this.facePresent / this.samples) * 100),
      eyeContactPct: Math.round((this.eyeContact / this.samples) * 100),
      samples: this.samples,
    };
  }
}

/** Starts the tracker on a <video>. Samples ~4 times per second while `isActive()` returns true. */
export async function startAttentionTracker(
  video: HTMLVideoElement,
  isActive: () => boolean,
  onFrame?: (contact: boolean, face: boolean) => void,
) {
  const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  const landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
  });

  const counter = new AttentionCounter();
  let stopped = false;
  let lastTime = 0;

  const loop = (now: number) => {
    if (stopped) return;
    if (now - lastTime >= 250 && video.readyState >= 2) {
      lastTime = now;
      const result = landmarker.detectForVideo(video, now);
      const face = result.faceLandmarks.length > 0;
      const contact = face && isEyeContact(result.facialTransformationMatrixes[0]?.data ?? null, result.faceBlendshapes[0]?.categories ?? []);
      onFrame?.(contact, face);
      if (isActive()) counter.add(face, contact);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return {
    counter,
    stop() {
      stopped = true;
      landmarker.close();
    },
  };
}
