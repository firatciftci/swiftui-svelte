import MapKit
import SvelteNative
import SwiftUI

struct MapAttributes: Decodable {
    let latitude: Double
    let longitude: Double
    var span: Double?
    var marker: String?
}

struct MapRegion: Encodable {
    let latitude: Double
    let longitude: Double
}

struct MapElement: View {
    let element: NativeElement
    let attributes: MapAttributes
    @State private var position = MapCameraPosition.automatic

    static let component = NativeComponent("mapview", of: MapAttributes.self, events: [Event("regionchange", of: MapRegion.self)]) {
        Self(element: $0, attributes: $1)
    }

    var body: some View {
        let span = attributes.span ?? 0.1
        let center = CLLocationCoordinate2D(latitude: attributes.latitude, longitude: attributes.longitude)
        Map(position: $position) {
            if let title = attributes.marker {
                Marker(title, coordinate: center)
                    .tint(Theme.colorBrand600)
            }
        }
        .onAppear { position = .region(Self.region(center, span)) }
        .onChange(of: [attributes.latitude, attributes.longitude, span]) {
            withAnimation { position = .region(Self.region(center, span)) }
        }
        .onMapCameraChange(frequency: .onEnd) { context in
            let center = context.region.center
            element.send("regionchange", MapRegion(latitude: center.latitude, longitude: center.longitude))
        }
    }

    private static func region(_ center: CLLocationCoordinate2D, _ span: Double) -> MKCoordinateRegion {
        MKCoordinateRegion(center: center, span: MKCoordinateSpan(latitudeDelta: span, longitudeDelta: span))
    }
}
