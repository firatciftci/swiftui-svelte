import SvelteNative
import UIKit

struct Photo: Encodable {
    let jpeg: Data
    let width: Int
    let height: Int
}

enum CameraError: NativeError {
    case noCamera
    case unreadable
    case busy
}

@MainActor
enum CameraModule {
    private static var isTaking = false

    static var module: NativeModule {
        NativeModule("camera") {
            Function("takePhoto") { (maxSize: Double?) async throws(CameraError) -> Photo? in
                try await takePhoto(
                    fitting: maxSize ?? 1024, available: UIImagePickerController.isSourceTypeAvailable(.camera), take: PhotoPicker.take)
            }
        }
    }

    static func takePhoto(fitting side: Double, available: Bool, take: () async -> UIImage?) async throws(CameraError) -> Photo? {
        guard available else { throw .noCamera }
        guard !isTaking else { throw .busy }
        isTaking = true
        defer { isTaking = false }
        guard let image = await take() else { return nil }
        guard let photo = await encode(image, fitting: side) else { throw .unreadable }
        return photo
    }

    @concurrent
    nonisolated private static func encode(_ image: UIImage, fitting side: Double) async -> Photo? {
        let scale = min(1, side / max(image.size.width, image.size.height))
        let size = CGSize(width: (image.size.width * scale).rounded(), height: (image.size.height * scale).rounded())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let resized = UIGraphicsImageRenderer(size: size, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: size))
        }
        guard let jpeg = resized.jpegData(compressionQuality: 0.8) else { return nil }
        return Photo(jpeg: jpeg, width: Int(size.width), height: Int(size.height))
    }
}

@MainActor
private final class PhotoPicker: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    private var continuation: CheckedContinuation<UIImage?, Never>?
    private static var current: PhotoPicker?

    static func take() async -> UIImage? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        var presenter = scenes.flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
        while let presented = presenter?.presentedViewController { presenter = presented }
        guard let presenter else { return nil }
        let picker = PhotoPicker()
        current = picker
        return await withCheckedContinuation { continuation in
            picker.continuation = continuation
            let controller = UIImagePickerController()
            controller.sourceType = .camera
            controller.delegate = picker
            presenter.present(controller, animated: true)
        }
    }

    func imagePickerController(
        _ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]
    ) {
        finish(picker, with: info[.originalImage] as? UIImage)
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        finish(picker, with: nil)
    }

    private func finish(_ picker: UIImagePickerController, with image: UIImage?) {
        picker.dismiss(animated: true)
        continuation?.resume(returning: image)
        continuation = nil
        Self.current = nil
    }
}
