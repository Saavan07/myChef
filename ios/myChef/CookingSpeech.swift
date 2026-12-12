import AVFoundation
import Observation
import Speech
import UserNotifications

// One short, user-initiated command. No continuous listening and no cloud fallback.
@MainActor @Observable
final class CookingSpeech {
  private let speaker = AVSpeechSynthesizer()
  private var recognizer: SFSpeechRecognizer?
  private var engine: AVAudioEngine?
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var recognition: SFSpeechRecognitionTask?
  private var timeout: Task<Void, Never>?
  private var silence: Task<Void, Never>?
  private var sessionID = UUID()
  private(set) var listening = false
  var message: String?
  func read(_ text: String) {
    stop()
    let line = text.replacingOccurrences(of: " F (", with: " degrees Fahrenheit (")
      .replacingOccurrences(of: " C)", with: " degrees Celsius)")
    let phrase = AVSpeechUtterance(string: line)
    phrase.voice = AVSpeechSynthesisVoice(language: "en-US")
    phrase.rate = 0.49
    speaker.speak(phrase)
  }
  func stop() {
    sessionID = UUID()
    timeout?.cancel()
    timeout = nil
    silence?.cancel()
    silence = nil
    speaker.stopSpeaking(at: .immediate)
    endCapture()
    recognition?.cancel()
    recognizer = nil
    recognition = nil
    request = nil
    engine = nil
    if listening {
      let audio = AVAudioSession.sharedInstance()
      try? audio.setActive(false, options: .notifyOthersOnDeactivation)
      try? audio.setCategory(.ambient)
    }
    listening = false
  }
  // Finish the input stream and allow recognition to finalize its transcript.
  // Silence and timeouts never turn a partial command into a timer or step.
  private func endCapture() {
    if let engine {
      engine.stop()
      engine.inputNode.removeTap(onBus: 0)
      self.engine = nil
    }
    request?.endAudio()
    request = nil
  }
  private func authorization() async -> Bool {
    let allowed: SFSpeechRecognizerAuthorizationStatus = await withCheckedContinuation {
      continuation in
      SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0) }
    }
    guard allowed == .authorized else { return false }
    return await AVAudioApplication.requestRecordPermission()
  }
  func listen(_ send: @escaping (String) -> Void) async {
    stop()
    message = nil
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US")),
      recognizer.isAvailable, recognizer.supportsOnDeviceRecognition
    else {
      message = "On-device English speech isn't available. Type a command or use the step buttons."
      return
    }
    let id = sessionID
    guard await authorization() else {
      message =
        "Speech and microphone access are needed to speak. You can type here or change permissions in Settings."
      return
    }
    guard id == sessionID, !Task.isCancelled else { return }
    self.recognizer = recognizer
    listening = true
    let audio = AVAudioSession.sharedInstance()
    do {
      try audio.setCategory(.record, mode: .measurement)
      try audio.setActive(true)
      let capture = AVAudioEngine()
      let request = SFSpeechAudioBufferRecognitionRequest()
      request.requiresOnDeviceRecognition = true
      request.shouldReportPartialResults = true
      request.taskHint = .confirmation
      self.request = request
      let input = capture.inputNode
      let format = input.outputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0 else {
        throw KitchenError("No microphone detected.")
      }
      input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
        request.append(buffer)
      }
      self.engine = capture
      capture.prepare()
      try capture.start()
      recognition = recognizer.recognitionTask(with: request) { [weak self] value, error in
        let text = value?.bestTranscription.formattedString
        let final = value?.isFinal == true
        Task { @MainActor in
          guard let self, id == self.sessionID else { return }
          self.silence?.cancel()
          if final || error != nil {
            self.complete(id, send, transcript: final ? text : nil)
          } else if let text, !text.trimmed.isEmpty, self.engine != nil {
            self.silence = Task { [weak self] in
              do { try await Task.sleep(for: .seconds(2)) } catch { return }
              guard let self, self.sessionID == id else { return }
              self.endCapture()
            }
          }
        }
      }
      timeout = Task { [weak self] in
        do { try await Task.sleep(for: .seconds(10)) } catch { return }
        guard self?.sessionID == id else { return }
        self?.endCapture()
        do { try await Task.sleep(for: .seconds(3)) } catch { return }
        self?.complete(id, send, transcript: nil)
      }
    } catch {
      stop()
      message = "Couldn't start listening. Check your microphone or type your command."
    }
  }
  private func complete(_ id: UUID, _ send: (String) -> Void, transcript: String?) {
    guard id == sessionID else { return }
    let command = transcript?.trimmed ?? ""
    stop()
    if command.isEmpty {
      message = "Couldn't hear a complete command. Tap Speak to retry or type below."
    } else {
      send(command)
    }
  }
}
enum CookingAlert {
  static func key(_ id: String) -> String { "myChef.timer." + id }
  static func cancel(_ id: String) {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: [key(id)])
    center.removeDeliveredNotifications(withIdentifiers: [key(id)])
  }
  static func reset() {
    // All pending alerts in myChef are cooking timers.
    let center = UNUserNotificationCenter.current()
    center.removeAllPendingNotificationRequests()
    center.removeAllDeliveredNotifications()
  }
  static func pending(_ id: String) async -> Bool {
    await UNUserNotificationCenter.current().pendingNotificationRequests().contains {
      $0.identifier == key(id)
    }
  }
  static func schedule(_ id: String, end: Date) async throws {
    let center = UNUserNotificationCenter.current()
    guard try await center.requestAuthorization(options: [.alert, .sound]) else {
      throw KitchenError(
        "The timer still runs. Enable notifications in Settings to get an alert outside myChef.")
    }
    let seconds = end.timeIntervalSinceNow
    guard seconds > 0 else { throw KitchenError("This timer already ended.") }
    let content = UNMutableNotificationContent()
    content.title = "Time's up"
    content.body = "Check your cooking timer in myChef."
    content.sound = .default
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, seconds), repeats: false)
    try await center.add(
      UNNotificationRequest(identifier: key(id), content: content, trigger: trigger))
  }
}
