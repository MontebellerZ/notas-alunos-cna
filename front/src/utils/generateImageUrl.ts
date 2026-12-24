function generateImageUrl(foto: string | null): string | null {
  if (!foto) {
    return null;
  }

  if (foto.startsWith("http://") || foto.startsWith("https://") || foto.startsWith("data:")) {
    return foto;
  }

  return new URL(foto, window.location.origin).toString();
}

export default generateImageUrl;
