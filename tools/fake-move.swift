// Virtual MIDI ports named like the Move's. stdin: "hex\n" goes to Bitwig; stdout: "hex\n" came from Bitwig.
import CoreMIDI
import Foundation
setvbuf(stdout, nil, _IOLBF, 0)
var client = MIDIClientRef(), src = MIDIEndpointRef(), dst = MIDIEndpointRef()
let name = "Ableton Move (Standalone Port)" as CFString
MIDIClientCreateWithBlock("fake-move" as CFString, &client, nil)
MIDISourceCreate(client, name, &src)
MIDIDestinationCreateWithBlock(client, name, &dst) { list, _ in
    for p in list.unsafeSequence() {
        let n = Int(p.pointee.length)
        withUnsafeBytes(of: p.pointee.data) { _ in }
        let raw = UnsafeRawPointer(p).advanced(by: MemoryLayout<MIDIPacket>.offset(of: \MIDIPacket.data)!)
        print((0..<n).map { String(format: "%02x", raw.load(fromByteOffset: $0, as: UInt8.self)) }.joined())
    }
}
MIDIObjectSetIntegerProperty(src, kMIDIPropertyUniqueID, 0x424c01); MIDIObjectSetIntegerProperty(dst, kMIDIPropertyUniqueID, 0x424c02)
while let l = readLine() {
    var b: [UInt8] = []; var i = l.startIndex
    while i < l.endIndex { let j = l.index(i, offsetBy: 2); b.append(UInt8(l[i..<j], radix: 16)!); i = j }
    var buf = [UInt8](repeating: 0, count: 2048)
    buf.withUnsafeMutableBytes { m in
        let list = m.baseAddress!.assumingMemoryBound(to: MIDIPacketList.self)
        let p = MIDIPacketListInit(list); _ = MIDIPacketListAdd(list, 2048, p, 0, b.count, b); MIDIReceived(src, list)
    }
}
