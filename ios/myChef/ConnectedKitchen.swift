import Foundation

// A configured HTTPS host is optional. Local-only release builds never contact
// a test server. Simulator development uses the same API as the browser.
private final class DirectRequest: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping @Sendable (URLRequest?) -> Void
  ) {
    completionHandler(nil)
  }
}
final class ConnectedKitchen {
  private let directRequest = DirectRequest()
  let server: URL?
  private let session: URLSession
  static var configuredServer: URL? {
    let raw = Bundle.main.object(forInfoDictionaryKey: "MYCHEF_SERVER_URL") as? String ?? ""
    if let url = URL(string: raw), url.scheme == "https", url.host != nil, url.user == nil,
      url.password == nil, url.query == nil, url.fragment == nil,
      url.path.isEmpty || url.path == "/"
    {
      return url
    }
    #if DEBUG && targetEnvironment(simulator)
      return URL(string: "http://127.0.0.1:4000")
    #else
      return nil
    #endif
  }
  init(server: URL? = ConnectedKitchen.configuredServer, session: URLSession? = nil) {
    self.server = server
    let config = URLSessionConfiguration.default
    config.httpShouldSetCookies = true
    config.httpCookieAcceptPolicy = .onlyFromMainDocumentDomain
    config.urlCache = nil
    config.requestCachePolicy = .reloadIgnoringLocalCacheData
    config.timeoutIntervalForRequest = 35
    self.session = session ?? URLSession(configuration: config)
  }
  func perform(
    _ path: String, method: String = "GET", body: Data? = nil, media: String = "application/json"
  ) async throws -> Data {
    guard let server, path.hasPrefix("/"), !path.hasPrefix("//"),
      let url = URL(string: path, relativeTo: server)?.absoluteURL, url.host == server.host,
      url.scheme == server.scheme, url.port == server.port, url.user == nil, url.password == nil
    else {
      throw KitchenError("This version uses a private kitchen on your iPhone.")
    }
    var request = URLRequest(url: url)
    request.httpMethod = method
    request.setValue("1", forHTTPHeaderField: "X-MyChef-Request")
    if let body {
      request.httpBody = body
      request.setValue(media, forHTTPHeaderField: "Content-Type")
    }
    let data: Data
    let response: URLResponse
    do {
      (data, response) = try await session.data(for: request, delegate: directRequest)
    } catch let error as URLError
      where error.code == .cancelled
    { throw CancellationError() } catch {
      throw KitchenError(
        "Can't reach your connected kitchen. Check your connection, then refresh to see what was saved."
      )
    }
    guard let http = response as? HTTPURLResponse else { throw KitchenError("No server response.") }
    guard (200..<300).contains(http.statusCode) else {
      let message =
        (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["detail"] as? String
      throw KitchenError(message ?? "Unable to complete that request.", status: http.statusCode)
    }
    return data
  }
  func forgetSession() {
    guard let server, let jar = session.configuration.httpCookieStorage else { return }
    for cookie in jar.cookies(for: server) ?? []
    where cookie.name == "mychef_session" {
      jar.deleteCookie(cookie)
    }
  }
}
