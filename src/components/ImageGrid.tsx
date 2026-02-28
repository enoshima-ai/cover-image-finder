import { useState, useEffect } from 'react';
import { Download, ArrowLeft, ArrowRight } from 'lucide-react';

interface ImageGridProps {
  subjectIDImageUrls: { id: string; urls: string[] }[];
  onImageClick: (url: string) => void;
}

const ImageGrid = ({ subjectIDImageUrls, onImageClick }: ImageGridProps) => {
  const [imageItems, setImageItems] = useState<{ id: string; urls: string[]; currentIndex: number }[]>([]);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const validateAndSelectImages = () => {
      setChecking(true);
      setImageItems([]);

      let completedCount = 0;
      const totalItems = subjectIDImageUrls.length;

      if (totalItems === 0) {
        setChecking(false);
        return;
      }

      subjectIDImageUrls.forEach(async (item) => {
        let foundUrl: string | null = null;

        for (const url of item.urls) {
          if (!isMounted) return;
          try {
            const proxyCheckUrl = `/api/download-image?url=${encodeURIComponent(url)}`;
            const response = await fetch(proxyCheckUrl, { method: 'HEAD' });
            
            if (response.ok) {
              const isValid = await new Promise<boolean>(resolve => {
                const img = new Image();
                img.onload = () => {
                  if (img.width > 100 && img.height > 100) resolve(true);
                  else resolve(false);
                };
                img.onerror = () => resolve(false);
                img.src = url;
              });

              if (isValid) {
                foundUrl = url;
                break; // Stop checking remaining URLs for this ID
              }
            }
          } catch (error) {
            console.error(`Error validating URL ${url}:`, error);
          }
        }

        if (!isMounted) return;

        if (foundUrl) {
          setImageItems(prev => [...prev, { id: item.id, urls: [foundUrl], currentIndex: 0 }]);
        }

        completedCount++;
        if (completedCount === totalItems) {
          setChecking(false);
        }
      });
    };

    validateAndSelectImages();

    return () => {
      isMounted = false;
    };
  }, [subjectIDImageUrls]);

  const handleDownload = async (url: string, id: string) => {
    try {
      const proxyUrl = `/api/download-image?url=${encodeURIComponent(url)}`;
      const response = await fetch(proxyUrl);
      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}: ${response.statusText}`);
      }
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', `${id.toUpperCase()}.jpg`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error('Error downloading image:', error);
      alert('Failed to download image.');
    }
  };

  const handleDownloadAll = async () => {
    for (const item of imageItems) {
      const currentUrl = item.urls[item.currentIndex];
      await handleDownload(currentUrl, item.id);
    }
  };

  return (
    <>
      {checking && imageItems.length === 0 && (
        <div className="text-center text-zinc-400 py-8">이미지 유효성 검사 중...</div>
      )}

      {!checking && imageItems.length === 0 && (
        <div className="text-center text-zinc-400 py-8">유효한 커버 이미지를 찾을 수 없습니다.</div>
      )}

      {imageItems.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {imageItems.map((item) => {
            const currentUrl = item.urls[item.currentIndex];
            return (
              <div
                key={item.id}
                className="relative group rounded-lg overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300"
              >
                <img
                  src={currentUrl}
                  alt={item.id}
                  className="w-full object-cover group-hover:scale-105 transition-transform duration-300 aspect-[3/2] cursor-pointer"
                  onClick={() => onImageClick(currentUrl)}
                />

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownload(currentUrl, item.id);
                  }}
                  className="absolute bottom-2 left-2 z-10 p-2 bg-blue-600 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  title="Download Image"
                >
                  <Download size={20} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {checking && imageItems.length > 0 && (
        <div className="text-center text-zinc-400 py-4">추가 이미지 로딩 중...</div>
      )}

      {imageItems.length > 0 && (
        <div className="text-center mt-4">
          <button
            onClick={handleDownloadAll}
            disabled={checking}
            className="px-6 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 disabled:bg-zinc-600 disabled:cursor-not-allowed transition-all duration-300"
          >
            {checking ? '로딩 중...' : 'Download All'}
          </button>
        </div>
      )}
    </>
  );
};

export default ImageGrid;
