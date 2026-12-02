import SwiftUI

enum SVGPath {
    static func parse(_ data: String) -> Path {
        var reader = Reader(bytes: Array(data.utf8))
        var builder = Builder()
        var command: UInt8 = 0
        while true {
            if let letter = reader.command() {
                command = letter
            } else if command == 0 || (command & ~0x20) == 0x5A || !reader.hasNumber() {
                break
            }
            guard let next = builder.apply(command, &reader) else { break }
            command = next
        }
        return builder.path
    }

    private struct Reader {
        static let commands = Array("MLHVCSQTAZmlhvcsqtaz".utf8)
        static let separators: Set<UInt8> = [0x20, 0x09, 0x0A, 0x0D, 0x2C]

        let bytes: Array<UInt8>
        var index = 0

        mutating func command() -> UInt8? {
            skipSeparators()
            guard index < bytes.count, Self.commands.contains(bytes[index]) else { return nil }
            index += 1
            return bytes[index - 1]
        }

        mutating func hasNumber() -> Bool {
            skipSeparators()
            guard index < bytes.count else { return false }
            let byte = bytes[index]
            return (0x30...0x39).contains(byte) || byte == 0x2E || Self.isSign(byte)
        }

        mutating func number() -> CGFloat? {
            skipSeparators()
            let start = index
            if index < bytes.count, Self.isSign(bytes[index]) { index += 1 }
            var digits = digitRun()
            if index < bytes.count, bytes[index] == 0x2E {
                index += 1
                digits += digitRun()
            }
            guard digits > 0 else {
                index = start
                return nil
            }
            exponent()
            guard let value = String(bytes: bytes[start..<index], encoding: .ascii).flatMap(Double.init), value.isFinite else {
                return nil
            }
            return CGFloat(value)
        }

        mutating func flag() -> Bool? {
            skipSeparators()
            guard index < bytes.count, bytes[index] == 0x30 || bytes[index] == 0x31 else { return nil }
            index += 1
            return bytes[index - 1] == 0x31
        }

        mutating func pair() -> CGPoint? {
            guard let x = number(), let y = number() else { return nil }
            return CGPoint(x: x, y: y)
        }

        private mutating func skipSeparators() {
            while index < bytes.count, Self.separators.contains(bytes[index]) { index += 1 }
        }

        private mutating func exponent() {
            guard index < bytes.count, bytes[index] == 0x65 || bytes[index] == 0x45 else { return }
            let mark = index
            index += 1
            if index < bytes.count, Self.isSign(bytes[index]) { index += 1 }
            if digitRun() == 0 { index = mark }
        }

        private mutating func digitRun() -> Int {
            let start = index
            while index < bytes.count, (0x30...0x39).contains(bytes[index]) { index += 1 }
            return index - start
        }

        private static func isSign(_ byte: UInt8) -> Bool {
            byte == 0x2D || byte == 0x2B
        }
    }

    private struct Builder {
        private(set) var path = Path()
        private var current = CGPoint.zero
        private var start = CGPoint.zero
        private var lastControl = CGPoint.zero
        private var previous: UInt8 = 0

        private var reflected: CGPoint {
            CGPoint(x: 2 * current.x - lastControl.x, y: 2 * current.y - lastControl.y)
        }

        mutating func apply(_ command: UInt8, _ reader: inout Reader) -> UInt8? {
            let origin = command & 0x20 != 0 ? current : CGPoint.zero
            let kind = command & ~0x20
            defer { previous = kind }
            switch kind {
            case 0x4D:
                guard let point = reader.pair() else { return nil }
                current = Self.offset(point, origin)
                start = current
                path.move(to: current)
                return command & 0x20 != 0 ? 0x6C : 0x4C
            case 0x4C:
                guard let point = reader.pair() else { return nil }
                line(to: Self.offset(point, origin))
            case 0x48:
                guard let x = reader.number() else { return nil }
                line(to: CGPoint(x: x + origin.x, y: current.y))
            case 0x56:
                guard let y = reader.number() else { return nil }
                line(to: CGPoint(x: current.x, y: y + origin.y))
            case 0x43:
                guard let first = reader.pair(), let second = reader.pair(), let end = reader.pair() else { return nil }
                cubic(Self.offset(first, origin), Self.offset(second, origin), Self.offset(end, origin))
            case 0x53:
                guard let second = reader.pair(), let end = reader.pair() else { return nil }
                let first = previous == 0x43 || previous == 0x53 ? reflected : current
                cubic(first, Self.offset(second, origin), Self.offset(end, origin))
            case 0x51:
                guard let control = reader.pair(), let end = reader.pair() else { return nil }
                quadratic(Self.offset(control, origin), Self.offset(end, origin))
            case 0x54:
                guard let end = reader.pair() else { return nil }
                let control = previous == 0x51 || previous == 0x54 ? reflected : current
                quadratic(control, Self.offset(end, origin))
            case 0x41:
                guard
                    let radii = reader.pair(), let rotation = reader.number(), let largeArc = reader.flag(),
                    let sweep = reader.flag(), let end = reader.pair()
                else { return nil }
                guard arc(to: Self.offset(end, origin), radii: radii, rotation: rotation, largeArc: largeArc, sweep: sweep)
                else { return nil }
            case 0x5A:
                path.closeSubpath()
                current = start
            default:
                return nil
            }
            return command
        }

        private static func offset(_ point: CGPoint, _ origin: CGPoint) -> CGPoint {
            CGPoint(x: point.x + origin.x, y: point.y + origin.y)
        }

        private mutating func line(to point: CGPoint) {
            path.addLine(to: point)
            current = point
        }

        private mutating func cubic(_ control1: CGPoint, _ control2: CGPoint, _ end: CGPoint) {
            path.addCurve(to: end, control1: control1, control2: control2)
            lastControl = control2
            current = end
        }

        private mutating func quadratic(_ control: CGPoint, _ end: CGPoint) {
            path.addQuadCurve(to: end, control: control)
            lastControl = control
            current = end
        }

        private mutating func arc(to end: CGPoint, radii: CGPoint, rotation: CGFloat, largeArc: Bool, sweep: Bool) -> Bool {
            guard end != current else { return true }
            guard radii.x != 0, radii.y != 0 else {
                line(to: end)
                return true
            }
            guard let arc = Arc(from: current, to: end, radii: radii, rotation: rotation, largeArc: largeArc, sweep: sweep)
            else { return false }
            for segment in arc.segments {
                path.addCurve(to: segment.end, control1: segment.control1, control2: segment.control2)
            }
            current = end
            return true
        }
    }

    private struct Arc {
        struct Segment {
            let control1: CGPoint
            let control2: CGPoint
            let end: CGPoint
        }

        private let center: CGPoint
        private let radii: CGPoint
        private let cosine: CGFloat
        private let sine: CGFloat
        private let startAngle: CGFloat
        private let sweepAngle: CGFloat
        private let end: CGPoint

        init?(from start: CGPoint, to end: CGPoint, radii input: CGPoint, rotation: CGFloat, largeArc: Bool, sweep: Bool) {
            let angle = rotation * .pi / 180
            let cosine = cos(angle)
            let sine = sin(angle)
            let halfX = (start.x - end.x) / 2
            let halfY = (start.y - end.y) / 2
            let primeX = cosine * halfX + sine * halfY
            let primeY = -sine * halfX + cosine * halfY
            let radii = Self.correctedRadii(CGPoint(x: abs(input.x), y: abs(input.y)), primeX: primeX, primeY: primeY)
            let sign: CGFloat = largeArc == sweep ? -1 : 1
            let factor = sign * Self.factor(radii, primeX: primeX, primeY: primeY)
            let centerPrimeX = factor * radii.x * primeY / radii.y
            let centerPrimeY = -factor * radii.y * primeX / radii.x
            let startVector = CGPoint(x: (primeX - centerPrimeX) / radii.x, y: (primeY - centerPrimeY) / radii.y)
            let endVector = CGPoint(x: (-primeX - centerPrimeX) / radii.x, y: (-primeY - centerPrimeY) / radii.y)
            var sweepAngle = Self.angle(from: startVector, to: endVector)
            if !sweep, sweepAngle > 0 { sweepAngle -= 2 * .pi }
            if sweep, sweepAngle < 0 { sweepAngle += 2 * .pi }
            guard sweepAngle.isFinite else { return nil }
            self.center = CGPoint(
                x: cosine * centerPrimeX - sine * centerPrimeY + (start.x + end.x) / 2,
                y: sine * centerPrimeX + cosine * centerPrimeY + (start.y + end.y) / 2)
            self.radii = radii
            self.cosine = cosine
            self.sine = sine
            self.startAngle = atan2(startVector.y, startVector.x)
            self.sweepAngle = sweepAngle
            self.end = end
        }

        var segments: Array<Segment> {
            let count = max(1, Int((abs(sweepAngle) / (.pi / 2)).rounded(.up)))
            let step = sweepAngle / CGFloat(count)
            let handle = 4 / 3 * tan(step / 4)
            var segments: Array<Segment> = []
            for index in 0..<count {
                let theta = startAngle + CGFloat(index) * step
                let next = theta + step
                segments.append(
                    Segment(
                        control1: point(cos(theta) - handle * sin(theta), sin(theta) + handle * cos(theta)),
                        control2: point(cos(next) + handle * sin(next), sin(next) - handle * cos(next)),
                        end: index == count - 1 ? end : point(cos(next), sin(next))))
            }
            return segments
        }

        private func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            CGPoint(
                x: center.x + radii.x * x * cosine - radii.y * y * sine,
                y: center.y + radii.x * x * sine + radii.y * y * cosine)
        }

        private static func correctedRadii(_ radii: CGPoint, primeX: CGFloat, primeY: CGFloat) -> CGPoint {
            let lambda = primeX * primeX / (radii.x * radii.x) + primeY * primeY / (radii.y * radii.y)
            guard lambda > 1 else { return radii }
            let scale = lambda.squareRoot()
            return CGPoint(x: radii.x * scale, y: radii.y * scale)
        }

        private static func factor(_ radii: CGPoint, primeX: CGFloat, primeY: CGFloat) -> CGFloat {
            let rx2 = radii.x * radii.x
            let ry2 = radii.y * radii.y
            let px2 = primeX * primeX
            let py2 = primeY * primeY
            let denominator = rx2 * py2 + ry2 * px2
            guard denominator > 0 else { return 0 }
            return max(0, (rx2 * ry2 - rx2 * py2 - ry2 * px2) / denominator).squareRoot()
        }

        private static func angle(from u: CGPoint, to v: CGPoint) -> CGFloat {
            atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y)
        }
    }
}
