import Foundation
import Vision

// Check the actual rendered screen before treating a screenshot as evidence.
let args = CommandLine.arguments
guard args.count == 3 else { exit(2) }
let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
let handler = VNImageRequestHandler(url: URL(fileURLWithPath: args[1]))
try handler.perform([request])
let output = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ")
func normalize(_ text: String) -> String {
    text.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "tr_TR"))
        .lowercased().replacingOccurrences(of: "ı", with: "i")
}
if !normalize(output).contains(normalize(args[2])) {
    print(output)
    exit(1)
}
