// Reads the text on a screenshot with macOS's own Vision, so a highlight lands on the words it is about. Nothing leaves this Mac.
//   swift ocr.swift picture.png  ->  {"w","h","lines":[{"text","x","y","w","h","words":[{"text","x","w"}]}]}   (shares of the picture, y down)
import AppKit
import Vision

func fail(_ message: String) -> Never { FileHandle.standardError.write(Data((message + "\n").utf8)); exit(1) }
guard CommandLine.arguments.count == 2, let image = NSImage(contentsOfFile: CommandLine.arguments[1]),
  let cg = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { fail("not a picture") }

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = false
request.recognitionLanguages = ["en-US", "id-ID"].filter { (try? request.supportedRecognitionLanguages().contains($0)) ?? ($0 == "en-US") }
do { try VNImageRequestHandler(cgImage: cg).perform([request]) } catch { fail("reading failed: \(error.localizedDescription)") }

func round4(_ v: CGFloat) -> Double { (Double(v) * 10000).rounded() / 10000 }
var lines = [[String: Any]]()
for found in request.results ?? [] {
  guard let best = found.topCandidates(1).first else { continue }
  let b = found.boundingBox, text = best.string
  var words = [[String: Any]]()
  var at = text.startIndex
  for part in text.split(separator: " ") {
    guard let r = text.range(of: part, range: at..<text.endIndex) else { continue }
    at = r.upperBound
    guard let box = try? best.boundingBox(for: r)?.boundingBox else { continue }
    words.append(["text": String(part), "x": round4(box.minX), "w": round4(box.width)])
  }
  lines.append(["text": text, "x": round4(b.minX), "y": round4(1 - b.maxY), "w": round4(b.width), "h": round4(b.height), "words": words])
}
lines.sort { ($0["y"] as! Double, $0["x"] as! Double) < ($1["y"] as! Double, $1["x"] as! Double) }
let out: [String: Any] = ["w": cg.width, "h": cg.height, "lines": lines]
print(String(data: try! JSONSerialization.data(withJSONObject: out, options: [.sortedKeys]), encoding: .utf8)!)
