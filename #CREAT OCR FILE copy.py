# create_ocr_json.py

import json
import torch
import easyocr
from tqdm import tqdm
import os

# --- 1. CONFIGURATION ---

# The input file from your original project that maps IDs to image paths
IMAGE_PATH_JSON = "D:\AIC\image_path_K19_L24.json" 

# The name of the output JSON file we will create
OUTPUT_JSON_FILE = "id_to_ocr_text_K19_L24.json"

# --- 2. INITIALIZE THE OCR MODEL ---

# Load the EasyOCR model. This happens only ONCE.
# We set gpu=True to use the GPU if available, which is much faster.
print("Loading the EasyOCR model into memory. This may take a moment...")
reader = easyocr.Reader(['en'], gpu=True) # Use ['en'] for English
print("EasyOCR model loaded successfully.")

# --- 3. LOAD THE IMAGE DATA ---

print(f"Loading image paths from '{IMAGE_PATH_JSON}'...")
with open(IMAGE_PATH_JSON, 'r') as f:
    id_to_path = json.load(f)

# Sort the items by their ID (as an integer) to ensure consistent order
# This is a CRITICAL step for matching vectors to IDs later.
try:
    sorted_items = sorted(id_to_path.items(), key=lambda item: int(item[0]))
except ValueError:
    print("Error: The keys in your JSON file could not be converted to integers for sorting.")
    exit()

print(f"Found {len(sorted_items)} images to process.")


# --- 4. THE MAIN OCR PROCESSING LOOP ---

# This dictionary will store our final results
ocr_results = {}

# Use tqdm to create a beautiful progress bar
print("Starting OCR processing on all images...")
for image_id_str, image_path in tqdm(sorted_items):
    # Ensure the image file actually exists before trying to read it
    if not os.path.exists(image_path):
        # If the file is missing, store an empty string for its text
        ocr_results[image_id_str] = ""
        continue
    
    try:
        # This is where the OCR happens. It reads the image and finds text.
        # detail=0 makes it faster by only returning the text, not coordinates.
        result = reader.readtext(image_path, detail=0, paragraph=True)
        
        # If the result list is not empty, join all found text pieces with a space.
        if result:
            extracted_text = " ".join(result)
        else:
            # If no text was found in the image, store an empty string.
            extracted_text = ""
            
    except Exception as e:
        # If any other error occurs (e.g., corrupted image), log it and store empty text.
        print(f"\nWarning: Could not process image ID {image_id_str} at '{image_path}'. Error: {e}")
        extracted_text = ""

    # Add the result to our dictionary. The key is the string ID.
    ocr_results[image_id_str] = extracted_text

print("\nOCR processing complete.")

# --- 5. SAVE THE RESULTS TO A JSON FILE ---

print(f"Saving extracted text to '{OUTPUT_JSON_FILE}'...")
with open(OUTPUT_JSON_FILE, 'w', encoding='utf-8') as f:
    # json.dump writes the dictionary to the file.
    # indent=4 makes the file nicely formatted and human-readable.
    json.dump(ocr_results, f, indent=4, ensure_ascii=False)

print("--- All Done! ---")
print(f"Your OCR data is now ready in '{OUTPUT_JSON_FILE}'.")
print("You can now use this file as the input for the 'build_ocr_index.py' script.")