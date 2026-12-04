// Fonetizador de Piper (espeak-ng compilado con Emscripten, paquete @diffusionstudio/piper-wasm, MIT).
declare module "@diffusionstudio/piper-wasm/build/piper_phonemize.js" {
  type Modulo = { callMain(args: string[]): void };
  const createPiperPhonemize: (opciones: Record<string, unknown>) => Promise<Modulo>;
  export default createPiperPhonemize;
}
