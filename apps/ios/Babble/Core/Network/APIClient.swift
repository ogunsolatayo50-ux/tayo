import Foundation

// MARK: - API Client

final class APIClient {
    static let shared = APIClient()

    private let session: URLSession
    private let baseURL: URL
    private let tokenStore: TokenStore

    // Certificate pinning: SHA-256 public key hashes of your server cert
    private let pinnedHashes: Set<String> = [
        // Replace with your actual certificate hash before App Store submission
        // openssl s_client -connect api.babble.app:443 | openssl x509 -pubkey -noout | openssl pkey -pubin -outform DER | openssl dgst -sha256 -binary | base64
        "REPLACE_WITH_ACTUAL_CERT_HASH_BEFORE_PRODUCTION"
    ]

    private init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 120
        config.httpAdditionalHeaders = [
            "Accept": "application/json",
            "X-Client-Platform": "ios",
            "X-Client-Version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
        ]

        // Enable gzip compression
        config.httpShouldSetCookies = false
        config.requestCachePolicy = .reloadIgnoringLocalCacheData

        tokenStore = KeychainTokenStore.shared
        baseURL = URL(string: APIConfig.baseURL)!

        let delegate = PinningURLSessionDelegate(pinnedHashes: [])  // Add hashes in production
        session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
    }

    // MARK: - Request

    func request<T: Decodable>(
        _ endpoint: Endpoint,
        responseType: T.Type = T.self
    ) async throws -> T {
        var request = try buildRequest(endpoint)
        if endpoint.requiresAuth {
            let token = try tokenStore.getAccessToken()
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }

        let (data, response) = try await session.data(for: request)
        try validateResponse(response, data: data)

        do {
            return try JSONDecoder.babble.decode(T.self, from: data)
        } catch {
            throw APIError.decodingError(error)
        }
    }

    func requestEmpty(_ endpoint: Endpoint) async throws {
        var request = try buildRequest(endpoint)
        if endpoint.requiresAuth {
            let token = try tokenStore.getAccessToken()
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        let (data, response) = try await session.data(for: request)
        try validateResponse(response, data: data)
    }

    func upload<T: Decodable>(
        _ endpoint: Endpoint,
        multipart: MultipartForm,
        responseType: T.Type = T.self
    ) async throws -> T {
        var request = try buildRequest(endpoint)
        if endpoint.requiresAuth {
            let token = try tokenStore.getAccessToken()
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        let boundary = "Boundary-\(UUID().uuidString)"
        request.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        request.httpBody = multipart.build(boundary: boundary)

        let (data, response) = try await session.data(for: request)
        try validateResponse(response, data: data)
        return try JSONDecoder.babble.decode(T.self, from: data)
    }

    // MARK: - Helpers

    private func buildRequest(_ endpoint: Endpoint) throws -> URLRequest {
        guard let url = URL(string: endpoint.path, relativeTo: baseURL) else {
            throw APIError.invalidURL
        }

        var components = URLComponents(url: url, resolvingAgainstBaseURL: true)!
        if let params = endpoint.queryParams {
            components.queryItems = params.map { URLQueryItem(name: $0.key, value: $0.value) }
        }

        var request = URLRequest(url: components.url!)
        request.httpMethod = endpoint.method.rawValue

        if let body = endpoint.body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder.babble.encode(body)
        }
        return request
    }

    private func validateResponse(_ response: URLResponse, data: Data) throws {
        guard let http = response as? HTTPURLResponse else { throw APIError.invalidResponse }
        switch http.statusCode {
        case 200...299: return
        case 401:
            throw APIError.unauthorized
        case 403:
            throw APIError.forbidden
        case 404:
            throw APIError.notFound
        case 422, 400:
            if let apiError = try? JSONDecoder.babble.decode(APIErrorResponse.self, from: data) {
                throw APIError.validationError(apiError.message)
            }
            throw APIError.badRequest
        case 429:
            throw APIError.rateLimited
        default:
            throw APIError.serverError(http.statusCode)
        }
    }
}

// MARK: - Endpoint

struct Endpoint {
    let path: String
    let method: HTTPMethod
    let body: Encodable?
    let queryParams: [String: String]?
    let requiresAuth: Bool

    init(
        _ path: String,
        method: HTTPMethod = .get,
        body: Encodable? = nil,
        queryParams: [String: String]? = nil,
        requiresAuth: Bool = true
    ) {
        self.path = path
        self.method = method
        self.body = body
        self.queryParams = queryParams
        self.requiresAuth = requiresAuth
    }
}

enum HTTPMethod: String {
    case get = "GET", post = "POST", patch = "PATCH", put = "PUT", delete = "DELETE"
}

// MARK: - Errors

enum APIError: LocalizedError {
    case invalidURL, invalidResponse, unauthorized, forbidden, notFound
    case badRequest, rateLimited, serverError(Int)
    case validationError(String), decodingError(Error), networkError(Error)

    var errorDescription: String? {
        switch self {
        case .unauthorized:         return "Session expired. Please log in again."
        case .forbidden:            return "You don't have permission."
        case .notFound:             return "Resource not found."
        case .rateLimited:          return "Too many requests. Please wait."
        case .serverError(let c):   return "Server error (\(c))."
        case .validationError(let m): return m
        case .decodingError:        return "Response format error."
        default:                    return "Network error. Please check your connection."
        }
    }
}

struct APIErrorResponse: Decodable {
    let message: String
}

// MARK: - Certificate Pinning

private final class PinningURLSessionDelegate: NSObject, URLSessionDelegate {
    private let pinnedHashes: Set<String>
    init(pinnedHashes: Set<String>) { self.pinnedHashes = pinnedHashes }

    func urlSession(
        _ session: URLSession,
        didReceive challenge: URLAuthenticationChallenge,
        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void
    ) {
        guard
            challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
            let serverTrust = challenge.protectionSpace.serverTrust,
            pinnedHashes.isEmpty == false
        else {
            completionHandler(.performDefaultHandling, nil)
            return
        }

        let policy = SecPolicyCreateSSL(true, challenge.protectionSpace.host as CFString)
        SecTrustSetPolicies(serverTrust, policy)

        var error: CFError?
        guard SecTrustEvaluateWithError(serverTrust, &error),
              let cert = SecTrustGetCertificateAtIndex(serverTrust, 0),
              let publicKey = SecCertificateCopyKey(cert),
              let publicKeyData = SecKeyCopyExternalRepresentation(publicKey, nil) as Data?
        else {
            completionHandler(.cancelAuthenticationChallenge, nil)
            return
        }

        let hash = sha256(publicKeyData)
        if pinnedHashes.contains(hash) {
            completionHandler(.useCredential, URLCredential(trust: serverTrust))
        } else {
            completionHandler(.cancelAuthenticationChallenge, nil)
        }
    }

    private func sha256(_ data: Data) -> String {
        var digest = [UInt8](repeating: 0, count: Int(CC_SHA256_DIGEST_LENGTH))
        data.withUnsafeBytes { _ = CC_SHA256($0.baseAddress, CC_LONG(data.count), &digest) }
        return Data(digest).base64EncodedString()
    }
}

// MARK: - Multipart Form

struct MultipartForm {
    struct Part {
        let name: String
        let filename: String?
        let mimeType: String?
        let data: Data
    }

    var parts: [Part] = []
    var fields: [String: String] = [:]

    mutating func addField(_ name: String, value: String) { fields[name] = value }
    mutating func addFile(_ name: String, filename: String, mimeType: String, data: Data) {
        parts.append(Part(name: name, filename: filename, mimeType: mimeType, data: data))
    }

    func build(boundary: String) -> Data {
        var body = Data()
        let crlf = "\r\n"
        for (key, value) in fields {
            body.append("--\(boundary)\(crlf)")
            body.append("Content-Disposition: form-data; name=\"\(key)\"\(crlf)\(crlf)")
            body.append("\(value)\(crlf)")
        }
        for part in parts {
            body.append("--\(boundary)\(crlf)")
            var disp = "Content-Disposition: form-data; name=\"\(part.name)\""
            if let fn = part.filename { disp += "; filename=\"\(fn)\"" }
            body.append("\(disp)\(crlf)")
            if let mt = part.mimeType { body.append("Content-Type: \(mt)\(crlf)") }
            body.append(crlf)
            body.append(part.data)
            body.append(crlf)
        }
        body.append("--\(boundary)--\(crlf)")
        return body
    }
}

private extension Data {
    mutating func append(_ string: String) {
        if let data = string.data(using: .utf8) { append(data) }
    }
}

// MARK: - JSON Coders

extension JSONDecoder {
    static let babble: JSONDecoder = {
        let d = JSONDecoder()
        d.keyDecodingStrategy = .convertFromSnakeCase
        d.dateDecodingStrategy = .iso8601
        return d
    }()
}

extension JSONEncoder {
    static let babble: JSONEncoder = {
        let e = JSONEncoder()
        e.keyEncodingStrategy = .convertToSnakeCase
        e.dateEncodingStrategy = .iso8601
        return e
    }()
}

// MARK: - Config

enum APIConfig {
    static var baseURL: String {
        #if DEBUG
        return ProcessInfo.processInfo.environment["API_BASE_URL"] ?? "http://localhost:4000"
        #else
        return "https://api.babble.app"
        #endif
    }
}
