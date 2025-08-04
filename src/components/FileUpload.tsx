'use client';

import { useCallback, useState } from 'react';

interface FileUploadProps {
    onFileUpload: (file: File) => void;
    isLoading: boolean;
}

export default function FileUpload({ onFileUpload, isLoading }: FileUploadProps) {
    const [isDragActive, setIsDragActive] = useState(false);

    const handleDragEnter = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    }, []);

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragActive(false);

            const files = Array.from(e.dataTransfer.files);
            const ibtFile = files.find(file => file.name.toLowerCase().endsWith('.ibt'));

            if (ibtFile) {
                onFileUpload(ibtFile);
            } else {
                alert('Please upload a valid .ibt file');
            }
        },
        [onFileUpload],
    );

    const handleFileInput = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>) => {
            const files = Array.from(e.target.files || []);
            const ibtFile = files.find(file => file.name.toLowerCase().endsWith('.ibt'));

            if (ibtFile) {
                onFileUpload(ibtFile);
            } else {
                alert('Please upload a valid .ibt file');
            }
        },
        [onFileUpload],
    );

    return (
        <div
            className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragActive
                ? 'border-blue-400 bg-blue-500/10'
                : 'border-slate-600 hover:border-slate-500'
                } ${isLoading ? 'pointer-events-none opacity-50' : ''}`}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            <input
                type="file"
                accept=".ibt"
                onChange={handleFileInput}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                disabled={isLoading}
            />

            <div className="space-y-4 animate-fade-in">
                <div className="text-6xl animate-scale-in animate-delay-100">📁</div>
                <div className="animate-slide-up animate-delay-200">
                    <h3 className="text-lg font-semibold text-white mb-2">
                        {isDragActive ? 'Drop your IBT file here' : 'Upload IBT File'}
                    </h3>
                    <p className="text-sm text-slate-400">
                        Drag and drop your .ibt file here, or click to browse
                    </p>
                    <p className="text-xs text-slate-500 mt-2">
                        Only .ibt files are supported
                    </p>
                </div>

                <button
                    type="button"
                    className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg smooth-transition disabled:opacity-50 disabled:cursor-not-allowed hover-lift transform hover:scale-105 animate-scale-in animate-delay-300"
                    disabled={isLoading}
                >
                    {isLoading ? 'Processing...' : 'Choose File'}
                </button>
            </div>
        </div>
    );
} 