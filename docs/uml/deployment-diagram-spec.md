Create a UML DEPLOYMENT DIAGRAM for "Darija Translator", an LLM-powered REST service that translates
text to Moroccan Darija, with several client applications. It must clearly separate SERVER and CLIENT
nodes.

Output: one landscape diagram on a white background, readable when exported as an image.
Use standard UML 2 deployment notation: nodes as 3D boxes with «device» or «executionEnvironment»
stereotypes, software as «artifact» symbols inside them, and communication paths as solid lines
labelled with protocol and port. Clients on the left, application server in the centre, external
cloud services on the right.
Use ONLY the nodes, artifacts and connections listed below. Do not add databases, load balancers,
proxies or anything else (this system has none).

=== SERVER SIDE ===

«device» Application Server (developer PC, Windows 11)
  «executionEnvironment» Java 21 JVM
    «executionEnvironment» Embedded Apache Tomcat (port 8080)
      «artifact» darija-translator-0.0.1-SNAPSHOT.jar (Spring Boot)
         contains: SecurityConfig (HTTP Basic), TranslatorResource,
         GeminiTranslationService, GeminiSpeechService, GeminiClient
  «artifact» .env (GEMINI_API_KEY, APP_USER, APP_PASSWORD)  — read by the JAR at startup

=== CLIENT SIDE ===

1. «device» User PC — Chrome extension
   «executionEnvironment» Google Chrome (Manifest V3)
     «artifact» background.js (service worker; the only part that calls the REST API)
     «artifact» side panel (sidepanel.html, sidepanel.js, voice.js)
     «artifact» content.js (selection bubble on web pages)
     «artifact» offscreen document (audio playback)
     «artifact» chrome.storage.local (settings)

2. «device» PHP Web Server (localhost)
   «executionEnvironment» PHP 8.4 built-in web server (port 8000)
     «artifact» index.php, speech.php, TranslatorClient.php
     «artifact» config.local.php (API credentials)
   plus «device» User's Web Browser connected to it

3. «device» User PC — Python client
   «executionEnvironment» Python 3 interpreter
     «artifact» cli.py (command line), gui.py (Tkinter)
     «artifact» translator_client.py
     «artifact» .env (API credentials)

4. «device» User PC — Mobile app on Expo Web
   «executionEnvironment» Web Browser
     «artifact» React Native web bundle (App.tsx, api.ts, settings.ts, readAloud.ts)
   «executionEnvironment» Node.js — Expo / Metro dev server (port 8081)
     «artifact» Expo project (mobile/)

5. «device» iPhone — optional (draw with a dashed outline and label it "optional")
   «executionEnvironment» Expo Go
     «artifact» same React Native app

=== EXTERNAL CLOUD ===

«device» Google Cloud
  «executionEnvironment» Gemini API (generativelanguage.googleapis.com)
    «artifact» text model: gemini-2.5-flash
    «artifact» text-to-speech model: gemini-3.8-flash-tts

«device» Browser speech-recognition service (provided by Chrome)

=== COMMUNICATION PATHS ===

To the Application Server, port 8080, labelled "HTTP, Basic Auth (JSON → JSON / WAV)":
  Chrome extension (background.js)
  PHP Web Server
  Python client
  Mobile app in the web browser (http://localhost:8080, CORS)
  iPhone (dashed; "HTTP over Wi-Fi LAN, http://<PC LAN IP>:8080")

Other paths:
  User's Web Browser — PHP Web Server: "HTTP :8000" (the API credentials never reach this browser)
  Web Browser (mobile app) — Expo/Metro server: "HTTP :8081 (loads the app)"
  iPhone — Expo/Metro server: dashed, "HTTP over Wi-Fi LAN :8081 (loads the app)"
  Application Server — Gemini API: "HTTPS :443, REST generateContent, x-goog-api-key"
  Chrome extension — Browser speech-recognition service: "voice input (Web Speech API)"

Add these two UML notes:
  - "In the demo, all nodes except Google's cloud services (and the optional iPhone) run on the same PC."
  - "Only the Application Server holds the Gemini API key; clients never receive it."
