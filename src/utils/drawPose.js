export function drawPose(
  canvasCtx,
  poses
) {

  const canvas =
    canvasCtx.canvas

  canvasCtx.clearRect(
    0,
    0,
    canvas.width,
    canvas.height
  )

  if (!poses?.length) {
    return
  }

  const keypoints =
    poses[0].keypoints

  for (const point of keypoints) {

    if (
      !Number.isFinite(point.score) ||
      point.score < 0.3 ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      continue
    }

    canvasCtx.beginPath()

    canvasCtx.arc(
      point.x,
      point.y,
      10,
      0,
      Math.PI * 2
    )

    canvasCtx.fillStyle = 'red'

    canvasCtx.fill()
  }
}
