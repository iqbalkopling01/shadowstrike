export function drawPose(canvasCtx, results) {

  canvasCtx.clearRect(
    0,
    0,
    canvasCtx.canvas.width,
    canvasCtx.canvas.height
  )

  if (!results.poseLandmarks) {
    return
  }

  for (const landmark of results.poseLandmarks) {

    const x =
      landmark.x * canvasCtx.canvas.width

    const y =
      landmark.y * canvasCtx.canvas.height

    canvasCtx.beginPath()

    canvasCtx.arc(
      x,
      y,
      5,
      0,
      Math.PI * 2
    )

    canvasCtx.fillStyle = 'red'
    canvasCtx.fill()
  }
}