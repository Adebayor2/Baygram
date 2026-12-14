export function createCallPeerConnection(
  iceServers: RTCIceServer[],
): RTCPeerConnection {
  return new RTCPeerConnection({ iceServers });
}

export function stopMediaStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}
