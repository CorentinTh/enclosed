<script setup>
import { data } from '../data/configuration.data.ts'
</script>

# Self-Host Configuration

Configuring your self-hosted instance of Enclosed allows you to customize the application to better suit your environment and requirements. This guide covers the key environment variables you can set to control various aspects of the application, including port settings, security options, and storage configurations.

## Environment Variables

Enclosed is configured primarily through environment variables. Below is a list of the available variables, along with their descriptions and default values.

<div v-html="data" />

## Authentication sessions

When authentication is enabled, each session is tied to the configured email address and bcrypt hash in `AUTHENTICATION_USERS`. The signed token contains the email address and expiration time. The bcrypt hash stays on the server.

Users must sign in again after upgrading. Update every instance with the same configuration before relying on the new policy. An instance that removes a user or loads a replacement hash rejects that user's previous sessions on subsequent requests. Other users stay signed in. Requests already in progress can finish.

Restoring the original email and hash from a backup can reactivate an unexpired session. Generate a fresh bcrypt hash when restoring an account to prevent this. Rotate `AUTHENTICATION_JWT_SECRET` to end all sessions.

## Optional: Native HTTPS Configuration

If you want to use HTTPS without a reverse proxy, you can set the `SERVER_USE_HTTPS` environment variable to `true` and provide the necessary certificate and key files.

You can either use a single PFX file or separate key and certificate files. If you use separate files, you can provide the `SERVER_HTTPS_KEY`, `SERVER_HTTPS_CERT`, and `SERVER_HTTPS_CA` environment variables. If you use a PFX file, you can provide the `SERVER_HTTPS_PFX` and `SERVER_HTTPS_PASSPHRASE` environment variables.

To generate the necessary key and certificate files, you can use the following command:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -subj '/CN=localhost' -keyout private-key.pem -out certificate.pem
```

And if you want to generate a PFX file, you can use the following command:

```bash
openssl pkcs12 -certpbe AES-256-CBC -export -out test_cert.pfx -inkey private-key.pem -in certificate.pem -passout pass:sample
```

## Applying Configuration Changes

To apply your configuration changes, ensure that you have exported the environment variables in your shell or included them in your environment configuration file. Then, restart your Enclosed instance to apply the changes.

For Docker deployments, you can pass the environment variables directly when running the container:

```bash
docker run \
    -d --name enclosed \
    --restart unless-stopped \
    -p 8787:8787 \
    -v /path/to/local/data:/app/.data \
    -e SERVER_CORS_ORIGINS="https://example.com" \
    ghcr.io/corentinth/enclosed
```

## Next Steps

Once your instance is configured, you can proceed to explore advanced deployment options or set up monitoring to ensure your Enclosed instance runs smoothly. For a more complex setup, consider using [Docker Compose](./docker-compose) or deploying on a cloud provider.
