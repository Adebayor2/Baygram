"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
} from "lucide-react";
import { Avatar, Button, IconButton } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { useSocket } from "@/components/providers/SocketProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import { CallIceServersDocument } from "@/lib/graphql/generated/graphql";
import {
  createCallPeerConnection,
  stopMediaStream,
} from "@/lib/webrtc/peer";

type CallType = "AUDIO" | "VIDEO";
type CallStatus =
  | "incoming"
  | "ringing"
  | "connecting"
  | "connected"
  | "ended"
  | "failed";

type CallPeer = {
  username: string;
  fullName?: string;
  avatarUrl?: string | null;
};

type CallSession = {
  callId: string;
  peer: CallPeer;
  type: CallType;
  direction: "incoming" | "outgoing";
  status: CallStatus;
  message?: string;
  connectedAt?: number;
};

type CallContextValue = {
  startCall: (username: string, type: CallType, peer?: CallPeer) => void;
};

const CallContext = createContext<CallContextValue | null>(null);

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error("useCall must be used inside CallProvider.");
  return context;
}

type IncomingPayload = {
  callId: string;
  from: { username: string; avatarUrl: string | null };
  type: CallType;
};

type CallAck = { ok: boolean; callId?: string; code?: string };

function callError(code?: string) {
  switch (code) {
    case "BUSY":
    case "ALREADY_IN_CALL":
      return "This person is already on another call.";
    case "RATE_LIMITED":
      return "You’re making calls too quickly. Try again shortly.";
    case "FORBIDDEN":
      return "Calls aren’t available for this person.";
    case "NOT_FOUND":
      return "This person couldn’t be found.";
    default:
      return "The call couldn’t be started. Please try again.";
  }
}

function permissionError(error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError")
    return "Allow microphone and camera access to start the call.";
  if (error instanceof DOMException && error.name === "NotFoundError")
    return "No microphone or camera was found on this device.";
  return error instanceof Error ? error.message : "Media access failed.";
}

function getDisplayName(peer: CallPeer) {
  return peer.fullName || `@${peer.username}`;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const socket = useSocket();
  const { showToast } = useToast();
  const [call, setCall] = useState<CallSession | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const callRef = useRef<CallSession | null>(null);
  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const dismissalTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cleanupMedia = useCallback(() => {
    peerConnection.current?.close();
    peerConnection.current = null;
    stopMediaStream(localStreamRef.current);
    stopMediaStream(remoteStreamRef.current);
    localStreamRef.current = null;
    remoteStreamRef.current = null;
    pendingCandidates.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setMuted(false);
    setCameraOff(false);
  }, []);

  const finishCall = useCallback(
    (message: string, status: "ended" | "failed" = "ended") => {
      const current = callRef.current;
      if (!current || current.status === "ended" || current.status === "failed")
        return;
      cleanupMedia();
      const finished = { ...current, status, message } satisfies CallSession;
      callRef.current = finished;
      setCall(finished);
      if (dismissalTimer.current) clearTimeout(dismissalTimer.current);
      dismissalTimer.current = setTimeout(() => {
        setCall((active) => (active?.callId === current.callId ? null : active));
        callRef.current = null;
      }, 2800);
    },
    [cleanupMedia],
  );

  const acquireLocalMedia = useCallback(async (type: CallType) => {
    if (!navigator.mediaDevices?.getUserMedia)
      throw new Error("Calling isn’t supported by this browser.");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "VIDEO",
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const loadIceServers = useCallback(async (): Promise<RTCIceServer[]> => {
    const result = await graphqlRequest(CallIceServersDocument);
    return result.iceServers.map((server) => ({
      urls: server.urls,
      username: server.username ?? undefined,
      credential: server.credential ?? undefined,
    }));
  }, []);

  const createPeer = useCallback(
    async (callId: string, makeOffer: boolean) => {
      if (!socket || !localStreamRef.current)
        throw new Error("Call media is not ready.");
      const iceServers = await loadIceServers();
      const connection = createCallPeerConnection(iceServers);
      peerConnection.current = connection;
      localStreamRef.current.getTracks().forEach((track) => {
        connection.addTrack(track, localStreamRef.current!);
      });
      connection.onicecandidate = (event) => {
        if (event.candidate)
          socket.emit("webrtc:ice", {
            callId,
            data: event.candidate.toJSON(),
          });
      };
      connection.ontrack = (event) => {
        const stream = event.streams[0];
        if (stream) {
          remoteStreamRef.current = stream;
          setRemoteStream(stream);
        }
      };
      connection.onconnectionstatechange = () => {
        const status = connection.connectionState;
        if (status === "connected") {
          setCall((current) => {
            if (!current || current.callId !== callId) return current;
            const connected = {
              ...current,
              status: "connected" as const,
              connectedAt: current.connectedAt ?? Date.now(),
            };
            callRef.current = connected;
            return connected;
          });
        } else if (status === "connecting") {
          setCall((current) => {
            if (!current || current.callId !== callId) return current;
            const connecting = { ...current, status: "connecting" as const };
            callRef.current = connecting;
            return connecting;
          });
        } else if (status === "failed") {
          socket.emit("call:end", { callId });
          finishCall("The connection failed. Check your network and try again.", "failed");
        }
      };
      if (makeOffer) {
        const offer = await connection.createOffer();
        await connection.setLocalDescription(offer);
        socket.emit("webrtc:offer", {
          callId,
          data: connection.localDescription,
        });
      }
    },
    [finishCall, loadIceServers, socket],
  );

  const startCall = useCallback(
    async (username: string, type: CallType, peer?: CallPeer) => {
      if (!socket?.connected) {
        showToast("Connect to the internet before starting a call.");
        return;
      }
      if (callRef.current) {
        showToast("Finish your current call before starting another.");
        return;
      }
      let stream: MediaStream | null = null;
      try {
        stream = await acquireLocalMedia(type);
        const ack = await new Promise<CallAck>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error("The call request timed out.")),
            6000,
          );
          socket.timeout(5000).emit(
            "call:invite",
            { toUsername: username, type },
            (error: Error | null, response: CallAck) => {
              clearTimeout(timer);
              if (error) reject(error);
              else resolve(response);
            },
          );
        });
        if (!ack.ok || !ack.callId) {
          cleanupMedia();
          showToast(callError(ack.code));
          return;
        }
        const nextCall: CallSession = {
          callId: ack.callId,
          peer: peer ?? { username },
          type,
          direction: "outgoing",
          status: "ringing",
        };
        callRef.current = nextCall;
        setCall(nextCall);
      } catch (error) {
        if (stream) cleanupMedia();
        showToast(permissionError(error));
      }
    },
    [acquireLocalMedia, cleanupMedia, showToast, socket],
  );

  const acceptCall = useCallback(async () => {
    const current = callRef.current;
    if (!socket || !current || current.direction !== "incoming") return;
    try {
      await acquireLocalMedia(current.type);
      await createPeer(current.callId, false);
      socket.emit("call:accept", { callId: current.callId });
      const connecting = { ...current, status: "connecting" as const };
      callRef.current = connecting;
      setCall(connecting);
    } catch (error) {
      cleanupMedia();
      showToast(permissionError(error));
    }
  }, [acquireLocalMedia, cleanupMedia, createPeer, showToast, socket]);

  const declineCall = useCallback(() => {
    const current = callRef.current;
    if (!socket || !current) return;
    socket.emit(
      current.direction === "incoming" ? "call:reject" : "call:cancel",
      { callId: current.callId },
    );
    cleanupMedia();
    callRef.current = null;
    setCall(null);
  }, [cleanupMedia, socket]);

  const endCall = useCallback(() => {
    const current = callRef.current;
    if (!socket || !current) return;
    socket.emit(
      current.status === "ringing" ? "call:cancel" : "call:end",
      { callId: current.callId },
    );
    finishCall("Call ended.");
  }, [finishCall, socket]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    localStreamRef.current
      ?.getAudioTracks()
      .forEach((track) => (track.enabled = !next));
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const next = !cameraOff;
    localStreamRef.current
      ?.getVideoTracks()
      .forEach((track) => (track.enabled = !next));
    setCameraOff(next);
  }, [cameraOff]);

  useEffect(() => {
    if (!socket) return;
    const onIncoming = (payload: IncomingPayload) => {
      if (callRef.current) {
        socket.emit("call:reject", { callId: payload.callId });
        return;
      }
      const incoming: CallSession = {
        callId: payload.callId,
        peer: payload.from,
        type: payload.type,
        direction: "incoming",
        status: "incoming",
      };
      callRef.current = incoming;
      setCall(incoming);
    };
    const onAccepted = ({ callId }: { callId: string }) => {
      const current = callRef.current;
      if (!current || current.callId !== callId || current.direction !== "outgoing")
        return;
      const connecting = { ...current, status: "connecting" as const };
      callRef.current = connecting;
      setCall(connecting);
      void createPeer(callId, true).catch((error: unknown) => {
        socket.emit("call:end", { callId });
        finishCall(
          error instanceof Error ? error.message : "Could not connect the call.",
          "failed",
        );
      });
    };
    const onOffer = async ({
      callId,
      data,
    }: {
      callId: string;
      data: RTCSessionDescriptionInit;
    }) => {
      const connection = peerConnection.current;
      if (!connection || callRef.current?.callId !== callId) return;
      try {
        await connection.setRemoteDescription(data);
        for (const candidate of pendingCandidates.current)
          await connection.addIceCandidate(candidate);
        pendingCandidates.current = [];
        const answer = await connection.createAnswer();
        await connection.setLocalDescription(answer);
        socket.emit("webrtc:answer", {
          callId,
          data: connection.localDescription,
        });
      } catch (error) {
        socket.emit("call:end", { callId });
        finishCall(
          error instanceof Error ? error.message : "Could not answer the call.",
          "failed",
        );
      }
    };
    const onAnswer = async ({
      callId,
      data,
    }: {
      callId: string;
      data: RTCSessionDescriptionInit;
    }) => {
      const connection = peerConnection.current;
      if (!connection || callRef.current?.callId !== callId) return;
      try {
        await connection.setRemoteDescription(data);
        for (const candidate of pendingCandidates.current)
          await connection.addIceCandidate(candidate);
        pendingCandidates.current = [];
      } catch (error) {
        socket.emit("call:end", { callId });
        finishCall(
          error instanceof Error ? error.message : "Could not connect the call.",
          "failed",
        );
      }
    };
    const onIce = async ({
      callId,
      data,
    }: {
      callId: string;
      data: RTCIceCandidateInit;
    }) => {
      if (callRef.current?.callId !== callId) return;
      if (!peerConnection.current?.remoteDescription) {
        pendingCandidates.current.push(data);
        return;
      }
      try {
        await peerConnection.current.addIceCandidate(data);
      } catch {
        finishCall("A network candidate could not be added.", "failed");
      }
    };
    const onRejected = ({ callId }: { callId: string }) => {
      if (callRef.current?.callId === callId)
        finishCall("The call was declined.");
    };
    const onMissed = ({ callId }: { callId: string }) => {
      if (callRef.current?.callId === callId)
        finishCall("This call was missed.");
    };
    const onCanceled = ({ callId }: { callId: string }) => {
      if (callRef.current?.callId === callId)
        finishCall("The caller canceled the call.");
    };
    const onEnded = ({ callId }: { callId: string }) => {
      if (callRef.current?.callId === callId) finishCall("Call ended.");
    };
    const onFailed = ({ code }: { code?: string }) => {
      if (callRef.current?.direction === "outgoing")
        finishCall(callError(code), "failed");
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("webrtc:offer", onOffer);
    socket.on("webrtc:answer", onAnswer);
    socket.on("webrtc:ice", onIce);
    socket.on("call:rejected", onRejected);
    socket.on("call:missed", onMissed);
    socket.on("call:canceled", onCanceled);
    socket.on("call:ended", onEnded);
    socket.on("call:failed", onFailed);
    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("webrtc:offer", onOffer);
      socket.off("webrtc:answer", onAnswer);
      socket.off("webrtc:ice", onIce);
      socket.off("call:rejected", onRejected);
      socket.off("call:missed", onMissed);
      socket.off("call:canceled", onCanceled);
      socket.off("call:ended", onEnded);
      socket.off("call:failed", onFailed);
    };
  }, [createPeer, finishCall, socket]);

  useEffect(
    () => () => {
      if (dismissalTimer.current) clearTimeout(dismissalTimer.current);
      cleanupMedia();
    },
    [cleanupMedia],
  );

  return (
    <CallContext.Provider value={{ startCall }}>
      {children}
      {call ? (
        call.status === "incoming" ? (
          <IncomingCallSheet
            call={call}
            onAccept={() => void acceptCall()}
            onDecline={declineCall}
          />
        ) : (
          <CallScreen
            call={call}
            localStream={localStream}
            remoteStream={remoteStream}
            muted={muted}
            cameraOff={cameraOff}
            onToggleMute={toggleMute}
            onToggleCamera={toggleCamera}
            onEnd={endCall}
          />
        )
      ) : null}
    </CallContext.Provider>
  );
}

function IncomingCallSheet({
  call,
  onAccept,
  onDecline,
}: {
  call: CallSession;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) return;
    const context = new AudioContextConstructor();
    audioContext.current = context;
    const ring = () => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 440;
      gain.gain.value = 0.06;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.35);
    };
    void context.resume().then(ring).catch(() => undefined);
    const timer = setInterval(ring, 1800);
    return () => {
      clearInterval(timer);
      void context.close();
      audioContext.current = null;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/70 p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="incoming-call-title"
        className="w-full max-w-sm rounded-2xl bg-white p-7 text-center shadow-xl"
      >
        <Avatar
          name={getDisplayName(call.peer)}
          src={call.peer.avatarUrl ?? undefined}
          size={96}
          className="mx-auto"
        />
        <h2 id="incoming-call-title" className="mt-4 text-xl font-bold text-navy">
          {getDisplayName(call.peer)}
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Incoming {call.type === "VIDEO" ? "video" : "voice"} call
        </p>
        <div className="mt-7 flex justify-center gap-8">
          <div className="flex flex-col items-center gap-2">
            <IconButton
              label="Decline call"
              onClick={onDecline}
              className="size-14 bg-red-600 text-white hover:bg-red-700"
            >
              <PhoneOff size={23} aria-hidden="true" />
            </IconButton>
            <span className="text-xs text-ink-muted">Decline</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <IconButton
              label="Accept call"
              onClick={onAccept}
              className="size-14 bg-green-600 text-white hover:bg-green-700"
            >
              {call.type === "VIDEO" ? (
                <Video size={23} aria-hidden="true" />
              ) : (
                <Phone size={23} aria-hidden="true" />
              )}
            </IconButton>
            <span className="text-xs text-ink-muted">Accept</span>
          </div>
        </div>
      </section>
    </div>
  );
}

function CallScreen({
  call,
  localStream,
  remoteStream,
  muted,
  cameraOff,
  onToggleMute,
  onToggleCamera,
  onEnd,
}: {
  call: CallSession;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  cameraOff: boolean;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onEnd: () => void;
}) {
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteAudio = useRef<HTMLAudioElement>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (remoteVideo.current) remoteVideo.current.srcObject = remoteStream;
  }, [remoteStream]);

  useEffect(() => {
    if (localVideo.current) localVideo.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (remoteAudio.current) remoteAudio.current.srcObject = remoteStream;
  }, [remoteStream]);

  useEffect(() => {
    if (!call.connectedAt || call.status !== "connected") return;
    const update = () =>
      setElapsed(Math.floor((Date.now() - call.connectedAt!) / 1000));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [call.connectedAt, call.status]);

  const status =
    call.status === "ringing"
      ? "Calling..."
      : call.status === "connecting"
        ? "Connecting..."
        : call.status === "connected"
          ? `${Math.floor(elapsed / 60)
              .toString()
              .padStart(2, "0")}:${(elapsed % 60).toString().padStart(2, "0")}`
          : call.message || "Call ended.";

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-navy text-white">
      {call.type === "AUDIO" && remoteStream ? (
        <audio ref={remoteAudio} autoPlay aria-label="Call audio" />
      ) : null}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {call.type === "VIDEO" && remoteStream ? (
          <video
            ref={remoteVideo}
            autoPlay
            playsInline
            aria-label={`${getDisplayName(call.peer)} video`}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center">
            <Avatar
              name={getDisplayName(call.peer)}
              src={call.peer.avatarUrl ?? undefined}
              size={96}
            />
            <h1 className="mt-5 text-2xl font-bold">
              {getDisplayName(call.peer)}
            </h1>
          </div>
        )}
        {call.type === "VIDEO" && localStream ? (
          <video
            ref={localVideo}
            autoPlay
            muted
            playsInline
            aria-label="Your video"
            className={`absolute bottom-5 right-5 aspect-video w-28 rounded-lg bg-black object-cover shadow-lg sm:bottom-8 sm:right-8 sm:w-44 ${
              cameraOff ? "hidden" : ""
            }`}
          />
        ) : null}
        <div className="absolute left-0 right-0 top-0 bg-gradient-to-b from-black/50 to-transparent p-6 text-center">
          <p role="status" className="text-sm font-medium">
            {status}
          </p>
        </div>
      </div>
      <div className="flex min-h-24 items-center justify-center gap-4 bg-black/20 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        {call.status === "connected" ? (
          <>
            <Button
              variant="secondary"
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              onClick={onToggleMute}
              className="size-12 rounded-full p-0"
            >
              {muted ? <MicOff size={19} /> : <Mic size={19} />}
            </Button>
            {call.type === "VIDEO" ? (
              <Button
                variant="secondary"
                aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}
                onClick={onToggleCamera}
                className="size-12 rounded-full p-0"
              >
                {cameraOff ? <CameraOff size={19} /> : <Camera size={19} />}
              </Button>
            ) : null}
          </>
        ) : null}
        {call.status === "ended" || call.status === "failed" ? null : (
          <IconButton
            label="End call"
            onClick={onEnd}
            className="size-12 bg-red-600 text-white hover:bg-red-700"
          >
            <PhoneOff size={21} aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </div>
  );
}
