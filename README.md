# Lembra_Ai.app

## Publicar o backend de transcrição no Render

1. No Render, crie um Blueprint a partir deste repositório e informe `GEMINI_API_KEY` como segredo quando solicitado.
2. Após o deploy, confirme que `https://<servico>.onrender.com/health` retorna `{"status":"ok"}`.
3. O endpoint público já está configurado em `.env.production`. Gere os arquivos Android com:

   ```powershell
   npm run build
   npx cap sync android
   ```

O endereço é público e pode ficar no APK; a chave Gemini permanece apenas nas variáveis do servidor. O serviço limita cada IP a 20 transcrições por 15 minutos. No plano gratuito do Render, o primeiro acesso após inatividade pode demorar.