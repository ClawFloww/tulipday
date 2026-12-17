import Capacitor
import CoreLocation

/// Locatie via CoreLocation in plaats van de geolocatie van WebKit.
/// WebKit vraagt in een app (naast de iOS-vraag) zelf nog om toestemming,
/// met "localhost" als afzender. lib/nativeGeolocation.ts zet
/// navigator.geolocation in de iOS-app om naar deze plugin.
/// JS: registerPlugin("NativeLocation"):
///   startUpdates() / stopUpdates()  → fixes via listener "position", fouten via "error"
///   getCurrentPosition()            → één fix
///   setActivity({ mode })           → "car" | "bike" | "walk" | anders: algemeen
///   startHeading() / stopHeading()  → kompas via listener "heading"
@objc(NativeLocationPlugin)
public class NativeLocationPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {

    public let identifier = "NativeLocationPlugin"
    public let jsName = "NativeLocation"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startUpdates", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopUpdates", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getCurrentPosition", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setActivity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startHeading", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopHeading", returnType: CAPPluginReturnPromise),
    ]

    /// Oudere fixes zijn een bewaarde plek van CoreLocation, niet waar je nu bent
    private let maxFixAge: TimeInterval = 10
    /// Koers onzekerder dan dit (graden): niet doorgeven, de app schat hem dan zelf
    private let maxCourseAccuracy: CLLocationDirectionAccuracy = 30

    // Alles hieronder alleen op de main thread
    private var manager: CLLocationManager?
    private var watching = false
    private var pending: [CAPPluginCall] = []

    private func locationManager() -> CLLocationManager {
        if let manager { return manager }
        let m = CLLocationManager()
        m.delegate = self
        m.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        m.distanceFilter = kCLDistanceFilterNone
        m.activityType = .otherNavigation
        m.pausesLocationUpdatesAutomatically = false
        manager = m
        return m
    }

    @objc func startUpdates(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.watching = true
            self.update()
            call.resolve()
        }
    }

    @objc func stopUpdates(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.watching = false
            self.manager?.stopUpdatingLocation()
            call.resolve()
        }
    }

    /// Vervoer tijdens navigatie: CoreLocation filtert en voorspelt daar beter op
    /// (bij de auto o.a. plaatsing op de weg).
    @objc func setActivity(_ call: CAPPluginCall) {
        let mode = call.getString("mode")
        DispatchQueue.main.async {
            switch mode {
            case "car":          self.locationManager().activityType = .automotiveNavigation
            case "bike", "walk": self.locationManager().activityType = .fitness
            default:             self.locationManager().activityType = .otherNavigation
            }
            call.resolve()
        }
    }

    /// Kompas; de app staat altijd rechtop, dus de koers van de bovenkant. Heeft geen eigen toestemming nodig; het ware noorden volgt uit de locatie.
    @objc func startHeading(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let m = self.locationManager()
            if CLLocationManager.headingAvailable() {
                m.headingFilter = 1
                m.startUpdatingHeading()
            }
            call.resolve()
        }
    }

    @objc func stopHeading(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.manager?.stopUpdatingHeading()
            call.resolve()
        }
    }

    @objc func getCurrentPosition(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.pending.append(call)
            self.update()
        }
    }

    /// Vraagt zo nodig toestemming en start of stopt CoreLocation.
    private func update() {
        let m = locationManager()
        switch m.authorizationStatus {
        case .notDetermined:
            // Antwoord komt in locationManagerDidChangeAuthorization
            m.requestWhenInUseAuthorization()
        case .denied, .restricted:
            fail(code: 1, message: "Geen toestemming voor locatie", reject: "DENIED")
        default:
            if watching {
                m.startUpdatingLocation()
            } else if !pending.isEmpty {
                m.requestLocation()
            }
        }
    }

    private func fail(code: Int, message: String, reject: String) {
        let calls = pending
        pending = []
        calls.forEach { $0.reject(message, reject) }
        if watching {
            notifyListeners("error", data: ["code": code, "message": message])
        }
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined && (watching || !pending.isEmpty) {
            update()
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        // Ongeldig (negatieve nauwkeurigheid): overslaan
        guard let loc = locations.last(where: { $0.horizontalAccuracy >= 0 }) else { return }
        let courseOk = loc.course >= 0 && (loc.courseAccuracy < 0 || loc.courseAccuracy <= maxCourseAccuracy)
        let data: [String: Any] = [
            "latitude": loc.coordinate.latitude,
            "longitude": loc.coordinate.longitude,
            "accuracy": loc.horizontalAccuracy,
            "altitude": loc.verticalAccuracy >= 0 ? loc.altitude : NSNull(),
            "altitudeAccuracy": loc.verticalAccuracy >= 0 ? loc.verticalAccuracy : NSNull(),
            // Negatief of te onzeker = onbekend, net als null op het web
            "heading": courseOk ? loc.course : NSNull(),
            "speed": loc.speed >= 0 ? loc.speed : NSNull(),
            "timestamp": loc.timestamp.timeIntervalSince1970 * 1000,
        ]
        let calls = pending
        pending = []
        calls.forEach { $0.resolve(data) }
        // Bij het starten levert CoreLocation eerst een oude, bewaarde plek:
        // voor het volgen telt alleen waar je nu bent
        if watching && -loc.timestamp.timeIntervalSinceNow <= maxFixAge {
            notifyListeners("position", data: data)
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        notifyListeners("heading", data: [
            // Zonder locatie is het ware noorden onbekend (negatief); magnetisch scheelt hier ~2 graden
            "heading": newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading,
            "accuracy": newHeading.headingAccuracy,
        ])
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let code = (error as? CLError)?.code
        if code == .denied {
            fail(code: 1, message: error.localizedDescription, reject: "DENIED")
        } else if code == .locationUnknown && watching && pending.isEmpty {
            // Tijdelijk geen fix; CoreLocation blijft het proberen
        } else {
            fail(code: 2, message: error.localizedDescription, reject: "UNAVAILABLE")
        }
    }
}
