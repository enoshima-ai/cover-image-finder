import React, { useState, useEffect, useCallback, ChangeEvent, DragEvent } from 'react';
import ImageGrid from './components/ImageGrid';
import { makeImageURL } from './services/coverUrlService';
import { ArrowLeft, ArrowRight, Download } from 'lucide-react';

export default function App() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [subjectID, setSubjectID] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileProcessingLoading, setFileProcessingLoading] = useState(false);
  const [fileProcessingError, setFileProcessingError] = useState<string | null>(null);
  const [subjectIDImageUrls, setSubjectIDImageUrls] = useState<{ id: string, urls: string[] }[]>([]);


  const extractSubjectIDsFromFilename = (filename: string): string[] => {
    const regex = /[A-Z]{1,5}\s*-\s*\d{2,}/gi;
    const matches = filename.match(regex);
    return matches || [];
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileProcessingError(null);
    if (event.target.files) {
      const filesArray = Array.from(event.target.files) as File[];
      setSelectedFiles(filesArray);
      await processFiles(filesArray);
    }
  };

  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = async (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setFileProcessingError(null);
    const filesArray = Array.from(event.dataTransfer.files) as File[];
    setSelectedFiles(filesArray);
    await processFiles(filesArray);
  };

  const processFiles = async (files: File[]) => {
    setFileProcessingLoading(true);
    setUrls([]);
    setShowResults(false);
    setSubjectID('');
    setFileProcessingError(null);
    setSubjectIDImageUrls([]);

    try {
      let allSubjectIDs: string[] = [];

      for (const file of files) {
        const ids = extractSubjectIDsFromFilename(file.name);
        console.log(`IDs extracted from ${file.name}:`, ids);
        allSubjectIDs = [...allSubjectIDs, ...ids];
      }

      if (allSubjectIDs.length > 0) {
        const uniqueSubjectIDs = Array.from(new Set(allSubjectIDs));

        const generatedImageUrls = uniqueSubjectIDs.map(id => ({
            id: id,
            urls: makeImageURL(id)
        }));
        setSubjectIDImageUrls(generatedImageUrls);

        setSubjectID(uniqueSubjectIDs[0]);

        setShowResults(true);
      } else {
        setFileProcessingError('선택한 파일에서 품번(예: MIDA-493)을 찾을 수 없습니다.');
        setShowResults(false);
      }
    } catch (error) {
      console.error('Error processing files:', error);
      setFileProcessingError('파일 처리 중 오류가 발생했습니다. 개발자 콘솔을 확인해주세요.');
    } finally {
      setFileProcessingLoading(false);
    }
  };

  const handleGenerate = () => {
    if (!subjectID) return;
    setIsLoading(true);
    setShowResults(false);
    setSubjectIDImageUrls([]);

    const generatedUrls = makeImageURL(subjectID);
    setSubjectIDImageUrls([{ id: subjectID, urls: generatedUrls }]);

    setUrls(generatedUrls);
    setShowResults(true);
    setIsLoading(false);
  };

  const handleImageClickInGrid = (url: string) => {
    setSelectedImage(url);
  };





  return (
    <div className="bg-zinc-900 text-white min-h-screen font-sans flex flex-col items-center p-4">

      {selectedImage && (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50" onClick={() => setSelectedImage(null)}>
          <div className="relative w-full max-w-4xl h-full p-4">
            <img src={selectedImage} alt="Selected" className="w-full h-full object-contain" />
          </div>
        </div>
      )}

      <div className="w-full max-w-4xl bg-zinc-800 rounded-2xl shadow-2xl p-8 space-y-6">
        <header className="text-center">
          <h1 className="text-4xl font-bold tracking-tighter">Cover Image Finder</h1>
          <p className="text-zinc-400 mt-2">품번을 입력하거나, 파일을 드래그&드랍 해주세요.</p>
        </header>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-2xl mx-auto">
          <div className="flex items-center space-x-2 w-full sm:w-1/2">
            <input
              type="text"
              value={subjectID}
              onChange={(e) => setSubjectID(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder="MIDA-493"
              className="w-full px-4 py-3 bg-zinc-700 border border-zinc-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all duration-300"
            />
            <button
              onClick={handleGenerate}
              disabled={isLoading}
              className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:bg-zinc-600 disabled:cursor-not-allowed transition-all duration-300 whitespace-nowrap"
            >
              {isLoading ? '검색 중...' : '품번 검색'}
            </button>
          </div>

          <label
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`flex-1 border-2 border-dashed ${isDragOver ? 'border-blue-500 bg-zinc-700' : 'border-zinc-600 bg-zinc-800'} rounded-lg p-4 text-center transition-all duration-300 cursor-pointer flex items-center justify-center h-full`}
            htmlFor="file-upload"
          >
            <span className="text-zinc-400">Drag & drop files here</span>
            <input
              type="file"
              multiple
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
          </label>
        </div>
          {fileProcessingError && (
            <p className="text-red-500 text-center">Error: {fileProcessingError}</p>
          )}


        {showResults && subjectIDImageUrls.length > 0 && (
          <div className="space-y-4 pt-4">
            <h2 className="text-2xl font-semibold tracking-tight text-center"> </h2>
            <ImageGrid subjectIDImageUrls={subjectIDImageUrls} onImageClick={handleImageClickInGrid} />

          </div>
        )}
      </div>
    </div>
  );
}
