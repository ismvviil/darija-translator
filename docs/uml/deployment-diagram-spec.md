Create a SIMPLE, clean UML DEPLOYMENT DIAGRAM for "Darija Translator", a REST service that translates
text to Moroccan Darija, with several client applications.

Style: landscape, white background, large readable text, no crossing lines. Standard UML deployment
notation (3D node boxes, artifacts inside). Three columns: CLIENTS (left), SERVER (centre),
CLOUD (right). Use ONLY what is listed below; no database or other components.

=== CLIENTS (left column) ===

«device» Google Chrome
  «artifact» Chrome Extension (Manifest V3, side panel)

«device» PHP Web Server (port 8000)
  «artifact» PHP Client

«device» Python Runtime
  «artifact» Python Client (CLI and desktop GUI)

«device» Mobile Client (web browser, or iPhone with Expo Go)
  «artifact» React Native App (Expo)

=== SERVER (centre) ===

«device» Application Server
  «executionEnvironment» Java 21 / Embedded Tomcat (port 8080)
    «artifact» darija-translator.jar (Spring Boot REST API)

=== CLOUD (right) ===

«device» Google Cloud
  «artifact» Gemini API

=== CONNECTIONS ===

Each of the four clients → Application Server, labelled: "HTTP + Basic Auth"
Application Server → Gemini API, labelled: "HTTPS + API key"

Add one UML note: "For the demo, the server and clients run on the same PC."
