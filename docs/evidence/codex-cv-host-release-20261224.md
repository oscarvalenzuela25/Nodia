# Preparación del host Codex CV · 2026-12-24

El [PR 283](https://github.com/oscarvalenzuela25/Nodia/pull/283) actualizó
`Cargo.lock` del host nativo. El binario CV se preparó desde
`4174fbdca8ecbc614d386e700fa883f035f6a732`, árbol `8ff410c73b419c9cfbd805822f97ca99f2c905fd`.
Se cotejaron los SHA-256 de los 12 archivos del manifiesto con el árbol Git.

## Artefacto Linux x86-64

- `nodia-cv-codex-host-d90d72acc90fa550` y su manifiesto.
- Perfil `release`, ELF con símbolos eliminados y 147318992 bytes.
  La revisión de ABI verificó GLIBC máximo `2.34`
  y todas las bibliotecas enlazadas en Bookworm.
- SHA-256 del binario `d90d72acc90fa5506b7231ab7392dfaa4ada982af44a1f5f734f4dcf3c7789fe`.
- SHA-512 del binario `0209e0d4ae7374a539dc60fbd5f383381836e4c18328e00d05faf0a8c016ea98905003ebb79080d8837baf7ba54ca30df501aced8d2e2f161104b89503b9e2b9`.
- SHA-256 del manifiesto `f669c7f85a0c7c71877fd43ba792dc94f16351e4353ad7c5854a1a2e735cc1db`.
- SHA-512 del CLI Linux `0.171.0` `52f18aa24deab36a9c8f12983fac45e859710db3642b9af79544e1afb7c9c35ac978767a98b7e8481cda15e2c0d9dad787341227524adb88623cc609e087b7f6`.
  El paquete npm se verificó contra la integridad del lock de Server.

Se compilaron las dependencias fijadas con Rust `1.95.0` y el contenedor
Bookworm de `Dockerfile.build`. `cargo build --features cv --release --locked
--offline` se ejecutó sin red y con un trabajo Cargo. `package.py --profile
release --lane cv` comprobó capabilities, ELF y bibliotecas. El manifiesto
coincide con las capabilities del operador de producción.

Con el mismo binario y el catálogo empaquetado por el CLI oficial se probaron
`gpt-6.2-sol` y `gpt-6.1-terra` en `medium`. El alias `gpt-6.2-sol-latest`
se rechazó con `selection_changed` y `not_dispatched`. Los probes se hicieron
sin red ni perfil y registraron cero llamadas al proveedor.

## Rotación y reversión

El operador exige como predecesor el árbol productivo
`b867a2fcb7ee7cb86c3228db1b16b56a01128eb2` y su acreditación completa.
El ensayo de política local verificó el refresco del operador con CAS,
rotación, reversión byte a byte del registro y entorno, y verificación de
API y worker simulados. Pasaron 24 pruebas de política en Linux desechable.

El recibo acredita preparación local. La instalación y el comprobante
`codex_cv_runtime` se verifican en la VPS siguiendo el
[procedimiento de rotación](../../ops/production/ai-runtime/README.md#rotar-un-host-codex-cv-ya-registrado).
