# Grava as credenciais do Mercado Pago do Cortex sem mostrar nem guardar no histórico.
# Produção vai direto para a VPS (Docker secret). Teste fica só neste PC, para o ensaio no sandbox.
param([string]$Servidor = 'root@147.93.116.186', [string]$Chave = "$HOME\.ssh\trocafig_deploy")
$ErrorActionPreference = 'Stop'

function Read-Escondido([string]$Rotulo) {
  $seguro = Read-Host -Prompt $Rotulo -AsSecureString
  $ponteiro = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ponteiro).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ponteiro) }
}
function Test-Token([string]$Token) {
  try { $null = Invoke-RestMethod -Uri 'https://api.mercadopago.com/users/me' -Headers @{ Authorization = "Bearer $Token" } -TimeoutSec 20; return $true } catch { return $false }
}
function Save-Segredo([string]$Nome, [string]$Valor) {
  $Valor | & ssh -i $Chave $Servidor "tr -d ' \t\r\n' | docker secret create $Nome - >/dev/null"
  if ($LASTEXITCODE -ne 0) { throw "Não foi possível gravar $Nome (talvez já exista). Nada foi mostrado na tela." }
  Write-Host "  gravado: $Nome" -ForegroundColor Green
}

Write-Host 'Cole cada valor e tecle Enter. Nada aparece na tela. Enter vazio pula o item.' -ForegroundColor Yellow
$teste = Read-Escondido '1) Access Token de TESTE'
$producao = Read-Escondido '2) Access Token de PRODUÇÃO'
$assinatura = Read-Escondido '3) Assinatura secreta do webhook (modo Produção)'

if ($teste -and $teste -eq $producao) { throw 'Os tokens de teste e de produção são iguais. Confira o seletor Teste/Produção no painel.' }
if ($teste) {
  if (-not (Test-Token $teste)) { throw 'O Mercado Pago recusou o token de TESTE.' }
  $pasta = "$HOME\.el-os\cortex"; $null = New-Item -ItemType Directory -Force $pasta
  [IO.File]::WriteAllText("$pasta\mp-teste.txt", $teste)
  Write-Host '  token de teste conferido e guardado neste PC' -ForegroundColor Green
}
if ($producao) {
  if (-not (Test-Token $producao)) { throw 'O Mercado Pago recusou o token de PRODUÇÃO.' }
  Save-Segredo 'cortex_mp_access_token' $producao
}
if ($assinatura) { Save-Segredo 'cortex_mp_webhook_secret' $assinatura }
Write-Host 'Pronto. Pode voltar ao Claude.' -ForegroundColor Yellow
