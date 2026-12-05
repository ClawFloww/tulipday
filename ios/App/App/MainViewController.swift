import Capacitor
import UIKit

/// Registreert de app-eigen Capacitor-plugins (zie Main.storyboard).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppleSignInPlugin())
        bridge?.registerPluginInstance(NativeLocationPlugin())
    }
}
