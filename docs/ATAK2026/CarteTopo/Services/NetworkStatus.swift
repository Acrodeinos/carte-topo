import Foundation
import Network
import Observation

/// État de la connexion. Hors ligne, l'app n'essaie pas d'appeler les services IGN
/// (pas d'attente de 15 s) et lit uniquement la carte intégrée, le cache et les zones téléchargées.
@Observable
final class NetworkStatus {
    static let shared = NetworkStatus()

    private(set) var online = true
    @ObservationIgnored private let monitor = NWPathMonitor()

    private init() {
        monitor.pathUpdateHandler = { [weak self] path in
            let ok = path.status == .satisfied
            DispatchQueue.main.async { self?.online = ok }
        }
        monitor.start(queue: DispatchQueue(label: "cartetopo.network"))
    }
}
